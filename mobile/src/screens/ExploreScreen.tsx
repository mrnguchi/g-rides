import { DiscoverCarsMap } from "../components/DiscoverCarsMap";
import { RadiusDropdown, type SearchRadius } from '../components/RadiusDropdown';
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import { distanceKm } from "../utils/distance";
import { useRentals } from "../contexts/RentalContext";
import { listingVehicle } from "../services/rentals";
import { CarSearchBar } from "../components/CarSearchBar";
import { MaintenanceListings } from "../components/MaintenanceListings";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { HomeBottomNavigation } from "../components";
import { BONASSAMA_COORDINATE } from "../constants/mockVehicles";
import { colors, fonts, layout } from "../theme";
import type { Coordinate, Vehicle } from "../types/map";
import type { DiscoverCategory, MainTab } from "../types/navigation";

const brandLogos: Record<string, number> = {
  Toyota: require('../../assets/images/brands/toyota.png'),
  BMW: require('../../assets/images/brands/bmw.png'),
  'Mercedes-Benz': require('../../assets/images/brands/benz.png'),
  Mitsubishi: require('../../assets/images/brands/mitsubishi.png'),
  Acura: require('../../assets/images/brands/acura.png'),
};

export type DiscoverSearchState = {origin:Coordinate;locationLabel:string;query:string;brand:string;vehicleType:string;price:string;radiusKm:SearchRadius;fullscreen:boolean};
type DiscoverScreenProps = {
  searchState?: DiscoverSearchState;
  onSearchStateChange?: (state:DiscoverSearchState)=>void;
  category?: DiscoverCategory;
  onCategoryChange?: (category: DiscoverCategory) => void;
  onOpenVehicle?: (vehicle: Vehicle, userLocation: Coordinate) => void;
  onTabPress?: (tab: MainTab) => void;
  unreadMessagesCount?: number;
};
const categories: DiscoverCategory[] = [
  "Cars",
  "Maintenance",
  "Parts",
  "Towing",
  "Insurance",
];
const serviceImages = {
  Cars: require('../../assets/images/car (1).png'),
  Maintenance: require('../../assets/images/service icons/repair.png'),
  Parts: require('../../assets/images/service icons/spare parts.png'),
  Towing: require('../../assets/images/service icons/tow truck.png'),
  Insurance: require('../../assets/images/service icons/insurance.png'),
};
const priceOptions = [
  "Any price",
  "Under 30,000 XAF",
  "30,000 XAF and above",
] as const;
const serviceDescriptions = {
  Maintenance: "Book care and servicing for your vehicle.",
  Parts: "Find parts that fit your vehicle.",
  Towing: "Request towing and roadside assistance.",
  Insurance: "Explore cover for your vehicle.",
};

export function DiscoverScreen({
  searchState, onSearchStateChange,
  category = "Cars",
  onCategoryChange,
  onOpenVehicle,
  onTabPress,
  unreadMessagesCount = 0,
}: DiscoverScreenProps) {
  const insets = useSafeAreaInsets();
  const { listings } = useRentals();
  const [origin, setOrigin] = useState<Coordinate>(searchState?.origin ?? BONASSAMA_COORDINATE);
  const [locationLabel, setLocationLabel] = useState(searchState?.locationLabel ?? "Bonassama, Douala");
  const [fullscreen, setFullscreen] = useState(searchState?.fullscreen ?? false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const chosenLocation = useRef(!!searchState);
  const changeOrigin = (point: Coordinate, label: string) => {
    chosenLocation.current = true;
    setOrigin(point);
    setLocationLabel(label);
  };
  useEffect(() => {
    let active = true;
    void (async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) return;
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (active && !chosenLocation.current) {
        setOrigin(position.coords);
        setLocationLabel("My location");
      }
    })().catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const vehicles = useMemo(
    () =>
      listings.map(listingVehicle).map((car) => ({
        ...car,
        distanceKm: origin ? distanceKm(origin, car.coordinate) : 0,
      })),
    [listings, origin],
  );
  const brandOptions = [
    "All brands",
    ...new Set(vehicles.map((car) => car.brand)),
  ];
  const [query, setQuery] = useState(searchState?.query ?? "");
  const [showFilters, setShowFilters] = useState(false);
  const [brand, setBrand] = useState(searchState?.brand ?? "All brands");
  const [vehicleType, setVehicleType] = useState<string>(searchState?.vehicleType ?? "All types");
  const [price, setPrice] = useState<string>(searchState?.price ?? "Any price");
  const [radiusKm, setRadiusKm] = useState<SearchRadius>(searchState ? searchState.radiusKm : 5);
  useEffect(()=>{onSearchStateChange?.({origin,locationLabel,query,brand,vehicleType,price,radiusKm,fullscreen});},[origin,locationLabel,query,brand,vehicleType,price,radiusKm,fullscreen,onSearchStateChange]);
  const filterCount =
    Number(brand !== "All brands") +
    Number(vehicleType !== "All types") +
    Number(price !== "Any price");
  const cars = useMemo(() => {
    const result = vehicles.filter(
      (vehicle) =>
        vehicle.available &&
        (radiusKm === null || !origin || vehicle.distanceKm <= radiusKm) &&
        `${vehicle.brand} ${vehicle.model}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()) &&
        (brand === "All brands" || brand === vehicle.brand) &&
        (vehicleType === "All types" || vehicleType === vehicle.category) &&
        (price === "Any price" ||
          (price === "Under 30,000 XAF"
            ? vehicle.pricePerDayXaf < 30000
            : vehicle.pricePerDayXaf >= 30000)),
    );
    return result.sort(
      (a, b) => a.distanceKm - b.distanceKm || a.id.localeCompare(b.id),
    );
  }, [brand, price, query, radiusKm, vehicleType, vehicles, origin]);
  const clearFilters = () => {
    setQuery("");
    setBrand("All brands");
    setVehicleType("All types");
    setPrice("Any price");
  };
  const chips = (
    options: readonly string[],
    value: string,
    select: (value: string) => void,
  ) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}
      keyboardShouldPersistTaps="handled"
    >
      {options.map((option) => (
        <Pressable
          key={option}
          accessibilityRole="button"
          accessibilityState={{ selected: option === value }}
          onPress={() => select(option)}
          style={[styles.chip, option === value && styles.selectedChip]}
        >
          <Text
            style={[
              styles.chipText,
              option === value && styles.selectedChipText,
            ]}
          >
            {option}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
  const categoryTabs = (
    <View style={styles.tabContainer}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        {categories.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: item === category }}
            onPress={() => onCategoryChange?.(item)}
            style={[styles.tab, item === category && styles.activeTab]}
          >
            <Text
              style={[
                styles.tabText,
                item === category && styles.activeTabText,
              ]}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <SafeAreaView
        edges={category === "Cars" ? [] : ["top"]}
        style={styles.sheet}
      >
        {category === "Cars" ? (
          <>
            <DiscoverCarsMap
              cars={cars}
              center={origin}
              locationLabel={locationLabel}
              radius={radiusKm}
              onRadius={setRadiusKm}
              onCenter={changeOrigin}
              fullscreen={fullscreen}
              onFullscreen={setFullscreen}
              onServices={() => setServicesOpen(true)}
              onReset={clearFilters}
              onOpen={(vehicle) => onOpenVehicle?.(vehicle, origin)}
              header={
                <>
                  <View style={styles.searchContainer}>
                    <CarSearchBar
                      value={query}
                      onChangeText={setQuery}
                      onFilterPress={() => setShowFilters(true)}
                      filtersExpanded={showFilters}
                      filterCount={filterCount}
                    />
                  </View>
                </>
              }
            />
            <Modal
              transparent
              visible={showFilters}
              animationType="slide"
              onRequestClose={() => setShowFilters(false)}
            >
              <View style={styles.filterOverlay}>
                <Pressable
                  style={StyleSheet.absoluteFill}
                  accessibilityLabel="Close filters"
                  onPress={() => setShowFilters(false)}
                />
                <View
                  style={[
                    styles.filterSheet,
                    { paddingBottom: insets.bottom + 20 },
                  ]}
                >
                  <Text style={styles.sectionTitle}>Find your car</Text>
                  <ScrollView
                    style={{ maxHeight: 360 }}
                    contentContainerStyle={styles.filters}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={styles.filterLabel}>Distance</Text><RadiusDropdown value={radiusKm} onChange={setRadiusKm} /></View>
                    <Text style={styles.filterLabel}>Brand</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                      {brandOptions.map(option => <Pressable key={option} accessibilityRole="button" accessibilityState={{selected:option===brand}} onPress={()=>setBrand(option)} style={[styles.chip,{flexDirection:'row',alignItems:'center',gap:8},option===brand&&styles.selectedChip]}>
                        {brandLogos[option] && <Image source={brandLogos[option]} resizeMode="contain" style={{width:28,height:24}} />}
                        <Text style={[styles.chipText,option===brand&&styles.selectedChipText]}>{option}</Text>
                      </Pressable>)}
                    </ScrollView>
                    {vehicles.some((car) => car.category !== "Cars") && (
                      <>
                        <Text style={styles.filterLabel}>Vehicle type</Text>
                        {chips(
                          [
                            "All types",
                            ...new Set(
                              vehicles
                                .map((car) => car.category)
                                .filter((type) => type !== "Cars"),
                            ),
                          ],
                          vehicleType,
                          setVehicleType,
                        )}
                      </>
                    )}
                    <Text style={styles.filterLabel}>Daily price</Text>
                    {chips(priceOptions, price, setPrice)}
                    <Pressable onPress={clearFilters}>
                      <Text style={styles.link}>Reset filters</Text>
                    </Pressable>
                  </ScrollView>
                  <Pressable
                    style={styles.applyFilters}
                    onPress={() => setShowFilters(false)}
                  >
                    <Text style={styles.applyText}>
                      Show {cars.length} cars
                    </Text>
                  </Pressable>
                </View>
              </View>
            </Modal>
          </>
        ) : category === "Maintenance" ? (
          <View style={styles.maintenance}>
            <MaintenanceListings afterSearch={categoryTabs} />
          </View>
        ) : (
          <>
            {categoryTabs}
            <View style={styles.empty}>
              <Text style={styles.sectionTitle}>{category}</Text>
              <Text style={styles.helper}>{serviceDescriptions[category]}</Text>
              <Text style={styles.helper}>Coming soon</Text>
            </View>
          </>
        )}
      </SafeAreaView>
      <Modal
        transparent
        visible={servicesOpen}
        animationType="slide"
        onRequestClose={() => setServicesOpen(false)}
      >
        <View style={styles.filterOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Close services menu"
            onPress={() => setServicesOpen(false)}
          />
          <View
            style={[styles.filterSheet, { paddingBottom: insets.bottom + 20 }]}
          >
            <View style={styles.serviceHandle} />
            <View style={styles.serviceHeading}><Text style={styles.sectionTitle}>Explore services</Text><Pressable accessibilityLabel="Close services" onPress={()=>setServicesOpen(false)} style={styles.serviceClose}><Ionicons name="close" size={22} color={colors.primaryDark}/></Pressable></View>
            {categories.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: item === category }}
                style={[styles.serviceOption,item===category&&styles.serviceSelected]}
                onPress={() => {
                  setServicesOpen(false);
                  setFullscreen(false);
                  onCategoryChange?.(item);
                }}
              >
                <View style={[styles.serviceIcon,item===category&&{backgroundColor:colors.primaryBrandBlue+'12'}]}><Image source={serviceImages[item]} resizeMode="contain" style={{width:26,height:26,tintColor:item===category?colors.primaryBrandBlue:colors.orange}} /></View>
                <Text
                  style={[
                    styles.tabText,
                    {flex:1,color:colors.primaryDark},
                    item === category && { color: colors.primaryBrandBlue },
                  ]}
                >
                  {item}
                </Text>
                <Ionicons
                  name={
                    item === category ? "checkmark-circle" : "chevron-forward"
                  }
                  size={20}
                  color={
                    item === category
                      ? colors.primaryBrandBlue
                      : colors.textSecondary
                  }
                />
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
      {!(fullscreen && category === "Cars") && (
        <HomeBottomNavigation
          activeTab="discover"
          onTabPress={onTabPress}
          unreadMessagesCount={unreadMessagesCount}
        />
      )}
    </View>
  );
}

export const ExploreScreen = DiscoverScreen;

const styles = StyleSheet.create({
  serviceHandle:{width:40,height:4,borderRadius:2,backgroundColor:colors.borderGray,alignSelf:'center',marginBottom:18},
  serviceHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:16},
  serviceClose:{width:36,height:36,borderRadius:18,backgroundColor:colors.backgroundLight,alignItems:'center',justifyContent:'center'},
  serviceIcon:{width:46,height:46,borderRadius:15,backgroundColor:colors.orange+'10',alignItems:'center',justifyContent:'center'},
  serviceSelected:{backgroundColor:colors.primaryBrandBlue+'08',borderColor:colors.primaryBrandBlue+'40'},
  serviceOption: {
    minHeight: 68,
    padding:10,
    gap:14,
    borderWidth:1,
    borderColor:'transparent',
    borderRadius:18,
    marginBottom:7,
    backgroundColor:colors.backgroundLight,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  filterOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: colors.primaryDark + "66",
  },
  filterSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
  },
  applyFilters: {
    minHeight: 50,
    borderRadius: 25,
    backgroundColor: colors.primaryBrandBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  applyText: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 15 },
  screen: { flex: 1, backgroundColor: colors.backgroundLight },
  sheet: { flex: 1, backgroundColor: colors.backgroundLight },
  searchContainer: {
    marginHorizontal: layout.screenGutter,
    marginTop: 12,
    marginBottom: 12,
  },
  maintenance: { flex: 1, paddingTop: 12 },
  tabContainer: { marginBottom: 4 },
  tabs: { paddingHorizontal: layout.screenGutter, gap: 8 },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: colors.backgroundLight,
  },
  activeTab: { backgroundColor: colors.primaryBrandBlue },
  tabText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textSecondary,
  },
  activeTabText: { color: colors.white },
  filters: { paddingVertical: 12, gap: 10 },
  filterLabel: {
    fontFamily: fonts.semiBold,
    color: colors.textPrimary,
    fontSize: 13,
  },
  chips: { gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: colors.backgroundLight,
  },
  selectedChip: { backgroundColor: "#EDF4FE" },
  chipText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  selectedChipText: { color: colors.primaryBrandBlue },
  link: {
    fontFamily: fonts.medium,
    color: colors.primaryBrandBlue,
    fontSize: 13,
  },
  sectionTitle: {
    fontFamily: fonts.semiBold,
    color: colors.textPrimary,
    fontSize: 21,
  },
  empty: {
    paddingHorizontal: layout.screenGutter,
    paddingVertical: 36,
    alignItems: "center",
    gap: 14,
  },
  helper: {
    fontFamily: fonts.regular,
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: "center",
  },
});
