import { searchRadiusLabel, type SearchRadius } from './RadiusDropdown';
import { searchPlaces, reversePlace } from '../services/openMapServices';
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Image,
  ScrollView,
  BackHandler,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import MapView, { Circle, Marker, Polyline, type Region } from "./OpenMap";
import { getRoutePreview, type RoutePreview } from '../services/routePreviewService';
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, moneyText } from "../theme";
import { androidShadow } from "../theme/androidShadow";
import { distanceKm } from "../utils/distance";
import type { Coordinate, Vehicle } from "../types/map";
import { CarCardImage } from "./CarCardImage";
import { RentalRefreshControl, RentalRefreshIndicator } from "./RentalRefreshControl";
import { RentalSyncStatus } from "./RentalSyncStatus";

type Props = {
  cars: Vehicle[];
  center: Coordinate;
  locationLabel: string;
  radius: SearchRadius;
  onRadius: (value: SearchRadius) => void;
  onCenter: (point: Coordinate, label: string) => void;
  fullscreen: boolean;
  onFullscreen: (value: boolean) => void;
  onServices: () => void;
  header: ReactNode;
  onOpen: (vehicle: Vehicle) => void;
  onReset: () => void;
};
const regionFor = (point: Coordinate, radius: number): Region => ({
  ...point,
  latitudeDelta: radius / 35,
  longitudeDelta:
    radius / (35 * Math.max(0.2, Math.cos((point.latitude * Math.PI) / 180))),
});
const compactPrice = (price: number) =>
  price >= 1000 ? `${+(price / 1000).toFixed(1)}k` : String(price);

function CompactCar({
  car,
  selected,
  onPress,
}: {
  car: Vehicle;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{selected}}
      accessibilityLabel={`${car.brand} ${car.model}, ${car.pricePerDayXaf} XAF per day. View car`}
      onPress={onPress}
      style={[s.car, selected && s.selectedCar]}
    >
      <View style={s.image}>
        <CarCardImage
          source={car.image}
          style={{ width: 116, height: 94, marginVertical: 0 }}
        />
      </View>
      <View style={s.carCopy}>
        <Text numberOfLines={1} style={[s.carName,selected&&s.activeText]}>
          {car.brand} {car.model}
        </Text>
        <Text numberOfLines={1} style={[s.meta,selected&&s.activeMuted]}>
          {[
            car.modelYear,
            car.transmission,
            car.seats ? `${car.seats} seats` : undefined,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        <View style={s.ratingRow}>
          <Ionicons name="star" color={selected?'#FFD79A':colors.orange} size={12} />
          <Text style={[s.rating,selected&&s.activeText]}>{car.rating.toFixed(1)}</Text>
          <Text style={[s.meta,selected&&s.activeMuted]}> · {car.distanceKm.toFixed(1)} km away</Text>
        </View>
        <View style={s.priceRow}>
          <Text style={[s.price,selected&&s.activeText]}>
            {car.pricePerDayXaf.toLocaleString()}{" "}
            <Text style={[s.currency,selected&&s.activeMuted]}>XAF</Text>
            <Text style={s.perDay}> /day</Text>
          </Text>
          <Ionicons
            name="arrow-forward"
            size={18}
            color={selected?colors.white:colors.primaryBrandBlue}
          />
        </View>
      </View>
    </Pressable>
  );
}

export function DiscoverCarsMap({
  cars,
  center,
  locationLabel,
  radius,
  onRadius,
  onCenter,
  fullscreen,
  onFullscreen,
  onServices,
  header,
  onOpen,
  onReset,
}: Props) {
  const insets = useSafeAreaInsets();
  const map = useRef<MapView>(null);
  const list = useRef<FlatList<Vehicle>>(null);
  const [height, setHeight] = useState(600);
  const [expanded, setExpanded] = useState(false);
  const sheetHeight = useRef(new Animated.Value(240)).current;
  const dragStart = useRef(240);
  const [selectedId, setSelectedId] = useState<string>();
  const [candidate, setCandidate] = useState<Coordinate>();
  const panned = useRef(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [place, setPlace] = useState("");
  const generation = useRef(0);
  const selected = cars.find((car) => car.id === selectedId);
  const selectedIndex = cars.findIndex(car => car.id === selectedId);
  const [activeRoute,setActiveRoute] = useState<{id:string;route:RoutePreview}>();
  const [routeStatus,setRouteStatus] = useState('');
  const route = activeRoute && activeRoute.id === selectedId ? activeRoute.route : undefined;
  useEffect(()=>{
    let active=true;
    setActiveRoute(undefined);
    if(!selected){setRouteStatus('');return;}
    setRouteStatus('Finding route…');
    void (async()=>{
      const permission=await Location.requestForegroundPermissionsAsync();
      if(!permission.granted)throw new Error('Enable location to see the driving route.');
      // The search centre can be another town: route from the actual device location.
      const position=await Location.getLastKnownPositionAsync({maxAge:10000,requiredAccuracy:30}) ?? await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High});
      if(!active)return;
      const result=await getRoutePreview({origin:position.coords,destination:selected.coordinate});
      if(!active)return;
      setActiveRoute({id:selected.id,route:result});setRouteStatus('');
      map.current?.fitToCoordinates(result.coordinates,{edgePadding:{top:insets.top+180,right:60,left:30,bottom:fullscreen?240:collapsedHeight+90},animated:true});
    })().catch(error=>{if(active)setRouteStatus(error instanceof Error?error.message:'Route unavailable. Car location is shown.');});
    return()=>{active=false};
  },[selectedId,selected?.coordinate.latitude,selected?.coordinate.longitude]);
  const collapsedHeight = height * 0.4;
  const expandedHeight = height * 0.82;
  const snap = (up: boolean) => {
    setExpanded(up);
    Animated.spring(sheetHeight, {
      toValue: up ? expandedHeight : collapsedHeight,
      useNativeDriver: false,
      damping: 28,
      stiffness: 220,
      mass: 1,
    }).start();
  };
  useEffect(() => {
    sheetHeight.setValue(expanded ? expandedHeight : collapsedHeight);
  }, [height]);
  useEffect(() => {
    map.current?.animateToRegion(regionFor(center, radius ?? 50), 450);
    panned.current = false;
    setCandidate(undefined);
  }, [center.latitude, center.longitude, radius]);
  useEffect(() => {
    if (selectedId && !cars.some((car) => car.id === selectedId))
      setSelectedId(undefined);
  }, [cars, selectedId]);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  useEffect(() => {
    if (!fullscreen) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      onFullscreen(false);
      return true;
    });
    return () => listener.remove();
  }, [fullscreen, onFullscreen]);
  const drag = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) =>
      Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderGrant: () => {
      sheetHeight.stopAnimation((value) => {
        dragStart.current = value;
      });
    },
    onPanResponderMove: (_, g) =>
      sheetHeight.setValue(
        Math.max(
          collapsedHeight,
          Math.min(expandedHeight, dragStart.current - g.dy),
        ),
      ),
    onPanResponderRelease: (_, g) =>
      snap(
        g.vy < -0.3 ||
          (g.vy <= 0.3 &&
            dragStart.current - g.dy > (collapsedHeight + expandedHeight) / 2),
      ),
    onPanResponderTerminate: () => snap(expanded),
  });
  // Group identical pickup points so every car is reachable, including seeded fleets.
  const groups = useMemo(() => {
    const points = new Map<string, Vehicle[]>();
    cars.forEach((car) => {
      const key = `${car.coordinate.latitude.toFixed(5)},${car.coordinate.longitude.toFixed(5)}`;
      points.set(key, [...(points.get(key) ?? []), car]);
    });
    return [...points.entries()];
  }, [cars]);
  const selectMarker = (vehicles: Vehicle[]) => {
    panned.current = false;
    setCandidate(undefined);
    // A marker is a location target, not a car carousel control. In particular,
    // repeated taps at a shared pickup point must not change the active rental.
    map.current?.animateToRegion(regionFor(vehicles[0].coordinate,1),400);
  };
  const focusCar = (car:Vehicle) => {
    panned.current=false;setCandidate(undefined);setSelectedId(car.id);
    map.current?.animateToRegion(regionFor(car.coordinate,1),400);
    if (!fullscreen)
      list.current?.scrollToIndex({
        index: cars.findIndex((item) => item.id === car.id),
        animated: true,
        viewPosition: 0,
      });
  };
  const choose = (point: Coordinate, label: string) => {
    onCenter(point, label);
    setCandidate(undefined);
    setSelectedId(undefined);
    setMessage("");
  };
  const locate = async () => {
    if (busy) return;
    const request = ++generation.current;
    setBusy(true);
    setMessage("");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted)
        throw new Error(
          "Location is off. Move the map and tap Search this area.",
        );
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (request === generation.current) {
        choose(position.coords, "My location");
        setLocationOpen(false);
      }
    } catch (error) {
      if (request === generation.current)
        setMessage(
          error instanceof Error
            ? error.message
            : "Unable to find your location. Move the map to choose an area.",
        );
    } finally {
      if (request === generation.current) setBusy(false);
    }
  };
  const searchPlace = async () => {
    if (!place.trim() || busy) return;
    const request = ++generation.current;
    setBusy(true);
    setMessage("");
    try {
      // Android's geocoder needs location permission even for a typed place.
      const results = await searchPlaces(place.trim());
      if (request !== generation.current) return;
      if (!results.length)
        throw new Error(
          "No location found. Add a city or move the map to your area.",
        );
      choose(results[0], place.trim());
      setLocationOpen(false);
    } catch {
      if (request === generation.current)
        setMessage(
          "Could not find that place. Try adding the city, or choose an area on the map.",
        );
    } finally {
      if (request === generation.current) setBusy(false);
    }
  };
  const closeLocation = () => {
    generation.current++;
    setBusy(false);
    setLocationOpen(false);
    setMessage("");
  };
  return (
    <View
      style={s.root}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
    >
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={regionFor(center, radius ?? 50)}
        onMapReady={() =>
          map.current?.animateToRegion(regionFor(center, radius ?? 50), 0)
        }
        moveOnMarkerPress={false}
        showsUserLocation
        showsMyLocationButton={false}
        toolbarEnabled={false}
        rotateEnabled={false}
        mapPadding={{
          top: insets.top + 120,
          left: 20,
          right: 20,
          bottom: fullscreen
            ? 95
            : Math.min(
                height - 200,
                expanded ? expandedHeight : collapsedHeight,
              ),
        }}
        onPanDrag={() => {
          panned.current = true;
        }}
        onRegionChangeComplete={(region) => {
          if (panned.current)
            setCandidate(distanceKm(center, region) > 0.1 ? region : undefined);
        }}
      >
        {radius !== null && <Circle
          center={center}
          radius={radius * 1000}
          strokeWidth={1.5}
          strokeColor={colors.primaryBrandBlue + "80"}
          fillColor={colors.primaryBrandBlue + "0C"}
        />}
        {route && <Polyline coordinates={route.coordinates} strokeColor={colors.primaryBrandBlue} strokeWidth={5} />}
        {groups.map(([key, group]) => (
          <Marker
            key={key}
            identifier={`car-${key}`}
            coordinate={group[0].coordinate}
            onPress={() => selectMarker(group)}
            pinColor={colors.primaryBrandBlue}
          >
            <View
              style={[
                s.marker,
                group.some((car) => car.id === selectedId) && s.markerSelected,
              ]}
            >
              <Text
                style={[
                  s.markerText,
                  group.some((car) => car.id === selectedId) && s.white,
                ]}
              >
                {compactPrice(
                  Math.min(...group.map((car) => car.pricePerDayXaf)),
                )}
                {group.length > 1 ? `+ · ${group.length}` : ""}
              </Text>
            </View>
          </Marker>
        ))}
      </MapView>
      <View
        pointerEvents="box-none"
        style={[s.top, { paddingTop: insets.top }]}
      >
        {header}
        <View style={s.controls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose search location"
            onPress={() => {
              setMessage("");
              setLocationOpen(true);
            }}
            style={s.location}
          >
            <Image source={require('../../assets/images/location - upgrade.png')} style={{width:20,height:20}} resizeMode="contain" />
            <Text numberOfLines={1} style={s.locationText}>
              {locationLabel} · {searchRadiusLabel(radius)}
            </Text>
            <Ionicons
              name="chevron-down"
              size={14}
              color={colors.textSecondary}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose a service. Currently Cars"
            onPress={onServices}
            style={s.servicesButton}
          >
            <Ionicons
              name="grid-outline"
              size={17}
              color={colors.primaryBrandBlue}
            />
            <Text style={s.link}>Cars</Text>
          </Pressable>
        </View>
        {!!candidate && (
          <Pressable
            style={s.searchArea}
            onPress={() => choose(candidate, "Selected map area")}
          >
            <Ionicons name="search" size={15} color={colors.primaryBrandBlue} />
            <Text style={s.link}>Search this area</Text>
          </Pressable>
        )}
        {!!message && !locationOpen && <Text style={s.message}>{message}</Text>}
      </View>
      {cars.length>0 && (!expanded || fullscreen) && <View style={[s.carNavigator,{bottom:fullscreen?(selected?240:90)+insets.bottom:collapsedHeight+14}]}>
        <View style={s.navigatorRow}>
          {selected && <Pressable accessibilityLabel="Previous car" onPress={()=>focusCar(cars[(selectedIndex-1+cars.length)%cars.length])} style={s.navigatorArrow}><Ionicons name="chevron-back" size={19} color={colors.primaryBrandBlue}/></Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel={selected?'Center active car on map':'Find first car on map'} onPress={()=>focusCar(selected??cars[0])} style={s.navigatorMain}>
            <Image source={require('../../assets/images/car (1).png')} resizeMode="contain" style={{width:24,height:22,tintColor:colors.primaryBrandBlue}}/>
            <Text style={s.navigatorText}>{selected?`${selectedIndex+1} / ${cars.length}`:'Find cars'}</Text>
          </Pressable>
          <Pressable accessibilityLabel={selected?'Next car':'Show first car'} onPress={()=>focusCar(cars[selected?(selectedIndex+1)%cars.length:0])} style={s.navigatorArrow}><Ionicons name="chevron-forward" size={19} color={colors.primaryBrandBlue}/></Pressable>
        </View>
        {selected && <Text numberOfLines={2} style={s.navigatorCaption}>{route?`${route.durationMinutes} min · ${(route.distanceMeters/1000).toFixed(1)} km`:routeStatus||`${selected.brand} ${selected.model}`}</Text>}
      </View>}
      {(!expanded || fullscreen) && (
        <View
          style={[
            s.mapButtons,
            {
              bottom: fullscreen
                ? (selected ? 240 : 90) + insets.bottom
                : collapsedHeight + 14,
            },
          ]}
        >
          <Pressable
            style={s.mapButton}
            accessibilityRole="button"
            accessibilityLabel={
              fullscreen ? "Exit full-screen map" : "Open full-screen map"
            }
            onPress={() => onFullscreen(!fullscreen)}
          >
            <Ionicons
              name={fullscreen ? "contract-outline" : "expand-outline"}
              size={22}
              color={colors.primaryDark}
            />
          </Pressable>
          <Pressable
            disabled={busy}
            style={s.mapButton}
            accessibilityRole="button"
            accessibilityLabel="Use my location"
            onPress={() => void locate()}
          >
            <Ionicons
              name="locate-outline"
              size={22}
              color={colors.primaryBrandBlue}
            />
          </Pressable>
        </View>
      )}
      {fullscreen ? (
        <View style={[s.fullFooter, { paddingBottom: insets.bottom + 12 }]}>
          {selected && (
            <CompactCar
              car={selected}
              selected
              onPress={() => onOpen(selected)}
            />
          )}
          <Pressable style={s.showCars} onPress={() => onFullscreen(false)}>
            <Ionicons name="list" size={19} color={colors.white} />
            <Text style={s.showCarsText}>Show cars · {cars.length}</Text>
          </Pressable>
        </View>
      ) : (
        <Animated.View style={[s.sheet, { height: sheetHeight }]}>
          <View {...drag.panHandlers}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                expanded ? "Collapse car list" : "Expand car list"
              }
              onPress={() => snap(!expanded)}
              style={s.handleArea}
            >
              <View style={s.handle} />
            </Pressable>
            <View style={s.sheetHeading}>
              <View>
                <Text style={s.heading}>Available cars</Text>
                <Text style={s.meta}>
                  {cars.length} available · {radius === null ? 'Any distance' : `within ${radius} km`}
                </Text>
              </View>
              <Pressable
                accessibilityLabel="Expand map"
                onPress={() => onFullscreen(true)}
                style={s.mapLink}
              >
                <Ionicons
                  name="map-outline"
                  size={17}
                  color={colors.primaryBrandBlue}
                />
                <Text style={s.link}>Map</Text>
              </Pressable>
            </View>
          </View>
          <FlatList
            ref={list}
            data={cars}
            keyExtractor={(car) => car.id}
            refreshControl={<RentalRefreshControl />}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              s.list,
              { paddingBottom: 100 + insets.bottom },
            ]}
            ListHeaderComponent={<><RentalRefreshIndicator /><RentalSyncStatus /></>}
            onScrollToIndexFailed={({ index }) =>
              list.current?.scrollToOffset({
                offset: index * 140,
                animated: true,
              })
            }
            ListEmptyComponent={
              <View style={s.empty}>
                <View style={s.emptyHalo}><View style={s.emptyOrbit} /><Image source={require('../../assets/images/car (1).png')} resizeMode="contain" style={s.emptyCar} /><View style={s.emptySearch}><Ionicons name="search" size={19} color={colors.white} /></View></View>
                <Text style={s.heading}>No cars in this area</Text>
                <Text style={s.emptyCopy}>
                  Your next ride may be a little further away.
                </Text>
                <Pressable onPress={() => {setLocationOpen(true);setMessage('');}} style={s.emptyAction}>
                  <Text style={s.emptyActionText}>Explore another area</Text><Ionicons name="arrow-forward" size={17} color={colors.white} />
                </Pressable>
                <Pressable onPress={onReset} style={{padding:8}}><Text style={s.link}>Reset filters</Text></Pressable>
              </View>
            }
            renderItem={({ item }) => (
              <CompactCar
                car={item}
                selected={item.id === selectedId}
                onPress={() => {
                  setSelectedId(item.id);
                  onOpen(item);
                }}
              />
            )}
          />
        </Animated.View>
      )}
      <Modal
        transparent
        visible={locationOpen}
        animationType="fade"
        onRequestClose={closeLocation}
      >
        <KeyboardAvoidingView
          style={s.modal}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeLocation}
            accessibilityLabel="Close location search"
          />
          <View style={s.dialog}>
            <Text style={s.heading}>Choose an area</Text>
            <Text style={s.emptyCopy}>
              Search a neighbourhood or city.
            </Text>
            <Text style={s.locationText}>Search radius</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
              {[null,5,10,15,20,30,50].map(value=><Pressable key={value ?? 'any'} accessibilityRole="radio" accessibilityState={{checked:radius===value}} onPress={()=>onRadius(value)} style={{paddingHorizontal:13,paddingVertical:10,borderRadius:20,backgroundColor:radius===value?colors.primaryBrandBlue:colors.surfaceGray}}><Text style={{color:radius===value?colors.white:colors.primaryDark,fontSize:13}}>{searchRadiusLabel(value)}</Text></Pressable>)}
            </ScrollView>
            <TextInput
              autoFocus
              value={place}
              onChangeText={setPlace}
              placeholder="e.g. Bonabéri, Douala"
              placeholderTextColor={colors.textSecondary}
              returnKeyType="search"
              onSubmitEditing={() => void searchPlace()}
              style={s.input}
            />
            {!!message && <Text style={s.emptyCopy}>{message}</Text>}
            <Pressable
              disabled={busy || !place.trim()}
              style={[s.showCars, (busy || !place.trim()) && { opacity: 0.5 }]}
              onPress={() => void searchPlace()}
            >
              <Text style={s.showCarsText}>
                {busy ? "Finding location…" : "Search location"}
              </Text>
            </Pressable>
            <Pressable
              disabled={busy}
              style={s.textButton}
              onPress={() => void locate()}
            >
              <Text style={s.link}>Use my location</Text>
            </Pressable>
            <Pressable style={s.textButton} onPress={closeLocation}>
              <Text style={s.meta}>Cancel</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const shadow = {
  shadowColor: colors.primaryDark,
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.07,
  shadowRadius: 10,
  ...androidShadow(2),
};
const s = StyleSheet.create({
  carNavigator:{position:'absolute',left:16,maxWidth:230,borderRadius:20,backgroundColor:colors.white,padding:5,...shadow},
  navigatorRow:{flexDirection:'row',alignItems:'center'},
  navigatorMain:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,minHeight:42,paddingHorizontal:12},
  navigatorArrow:{width:36,height:42,alignItems:'center',justifyContent:'center'},
  navigatorText:{fontFamily:fonts.semiBold,fontSize:13,color:colors.primaryDark},
  navigatorCaption:{fontSize:11,lineHeight:16,color:colors.textSecondary,paddingHorizontal:10,paddingBottom:6,maxWidth:210},
  servicesButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: colors.white,
    ...shadow,
  },
  root: { flex: 1, backgroundColor: colors.surfaceGray },
  top: { position: "absolute", top: 0, left: 0, right: 0 },
  controls: {
    flexDirection: "row",
    gap: 8,
    marginHorizontal: 20,
    marginTop: 8,
  },
  location: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    ...shadow,
  },
  locationText: {
    flex: 1,
    color: colors.primaryDark,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  searchArea: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    padding: 12,
    marginTop: 10,
    borderRadius: 22,
    backgroundColor: colors.white,
    ...shadow,
  },
  message: {
    margin: 12,
    padding: 10,
    backgroundColor: colors.white,
    borderRadius: 12,
    fontSize: 12,
    color: colors.textSecondary,
  },
  marker: {
    backgroundColor: colors.white,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.primaryBrandBlue,
  },
  markerSelected: { backgroundColor: colors.primaryBrandBlue },
  markerText: {
    color: colors.primaryDark,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  white: { color: colors.white },
  mapButtons: { position: "absolute", right: 18, gap: 8 },
  mapButton: {
    height: 44,
    width: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    ...shadow,
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    ...shadow,
  },
  handleArea: { height: 26, alignItems: "center", justifyContent: "center" },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderGray,
  },
  sheetHeading: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heading: {
    fontFamily: fonts.semiBold,
    fontSize: 18,
    color: colors.primaryDark,
  },
  mapLink: { flexDirection: "row", alignItems: "center", gap: 6, padding: 10 },
  link: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.primaryBrandBlue,
  },
  list: { paddingHorizontal: 16, paddingBottom: 14 },
  car: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    marginBottom: 10,
    minHeight: 128,
    borderRadius: 20,
    backgroundColor: colors.backgroundLight,
    borderWidth: 1,
    borderColor: "transparent",
  },
  selectedCar: {
    borderColor: "transparent",
    backgroundColor: colors.primaryBrandBlue,
  },
  activeText: {color:colors.white},
  activeMuted: {color:'#E7EDFF'},
  image: { width: 116, alignItems: "center", justifyContent: "center" },
  carCopy: { flex: 1, minWidth: 0 },
  carName: {
    color: colors.primaryDark,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  meta: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 4,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 5,
    gap: 3,
  },
  rating: { color: colors.primaryDark, fontSize: 11, fontFamily: fonts.medium },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
  },
  price: { ...moneyText, color: colors.primaryDark, fontSize: 13 },
  currency: { color: colors.textSecondary, fontSize: 10 },
  perDay: { color: colors.orange, fontSize: 11 },
  fullFooter: { position: "absolute", left: 16, right: 16, bottom: 0 },
  showCars: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    backgroundColor: colors.primaryBrandBlue,
    borderRadius: 25,
    paddingHorizontal: 18,
  },
  showCarsText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  empty: { padding: 24, paddingTop:30, alignItems: "center", gap: 12 },
  emptyHalo: { width:112,height:112,borderRadius:56,backgroundColor:colors.orange+'12',alignItems:'center',justifyContent:'center',marginBottom:8 },
  emptyOrbit: {position:'absolute',width:90,height:90,borderRadius:45,borderWidth:1,borderStyle:'dashed',borderColor:colors.orange+'55'},
  emptyCar: {width:64,height:52,tintColor:colors.orange},
  emptySearch: {position:'absolute',right:0,bottom:8,width:34,height:34,borderRadius:17,backgroundColor:colors.orange,alignItems:'center',justifyContent:'center',borderWidth:3,borderColor:colors.white},
  emptyAction: {flexDirection:'row',gap:10,alignItems:'center',justifyContent:'center',minHeight:46,paddingHorizontal:20,borderRadius:24,backgroundColor:colors.orange,marginTop:5},
  emptyActionText: {fontFamily:fonts.semiBold,fontSize:13,color:colors.white},
  emptyCopy: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
  },
  modal: {
    flex: 1,
    backgroundColor: colors.primaryDark + "66",
    justifyContent: "center",
    padding: 24,
  },
  dialog: {
    backgroundColor: colors.white,
    padding: 22,
    borderRadius: 24,
    gap: 14,
  },
  input: {
    backgroundColor: colors.backgroundLight,
    borderRadius: 14,
    padding: 14,
    fontFamily: fonts.regular,
    color: colors.primaryDark,
  },
  textButton: { alignItems: "center", padding: 8 },
});
