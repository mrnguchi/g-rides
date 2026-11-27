import { getRoutePreview } from '../services/routePreviewService';
import { searchPlaces, reversePlace } from '../services/openMapServices';
import { androidShadow } from '../theme/androidShadow';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline } from './OpenMap';
import { colors, fonts } from '../theme';
import type { Coordinate } from '../types/map';
import { CircleLoader } from './CircleLoader';

async function withTimeout<T>(operation: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Location lookup timed out.')), 15000);
    })]);
  } finally { if (timer) clearTimeout(timer); }
}

type Props = {
  readOnly?: boolean;
  expandedHeight?: number;
  delivery: boolean;
  pickup: Coordinate;
  pickupLabel: string;
  value?: Coordinate;
  address: string;
  onConfirm?: (coordinate: Coordinate, address: string) => void;
};

export function BookingLocationCard({ delivery, pickup, pickupLabel, value, address, onConfirm, expandedHeight = 520, readOnly = false }: Props) {
  const map = useRef<MapView>(null);
  const generation = useRef(0);
  const [expanded, setExpanded] = useState(false);
  const [pin, setPin] = useState(value ?? pickup);
  const [chosen, setChosen] = useState(!!value);
  const [origin, setOrigin] = useState<Coordinate>();
  const [route, setRoute] = useState<Coordinate[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const destination = delivery ? (expanded ? pin : value ?? pickup) : pickup;

  useEffect(() => () => { generation.current += 1; }, []);

  async function locate() {
    const current = ++generation.current;
    setBusy(true);
    setRoute([]);
    setLocationDenied(false);
    setMessage('Finding your location…');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        if (current === generation.current) {
          setLocationDenied(true);
          setMessage(delivery ? 'Location access is off.' : 'Enable location to see your route.');
        }
        return;
      }
      const position = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));
      if (current !== generation.current) return;
      const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      setOrigin(point);
      if (delivery) {
        setPin(point);
        setChosen(true);
        map.current?.animateToRegion({ ...point, latitudeDelta: 0.015, longitudeDelta: 0.015 });
        setMessage('');
      } else {
        setMessage('Finding a driving route…');
        const result = await getRoutePreview({origin:point,destination:pickup});
        if (current !== generation.current) return;
        setRoute(result.coordinates);
        map.current?.fitToCoordinates(result.coordinates, { edgePadding: { top: 70, right: 45, bottom: 45, left: 45 }, animated: true });
        setMessage(`${(result.distanceMeters / 1000).toFixed(1)} km · About ${result.durationMinutes} min`);
      }
    } catch (error) {
      if (current === generation.current) setMessage(delivery ? 'Could not find your location. Try again.' : 'Could not load the route. Try again.');
    } finally { if (current === generation.current) setBusy(false); }
  }

  async function confirm() {
    const current = ++generation.current;
    const confirmedPin = pin;
    setBusy(true);
    let label = `${confirmedPin.latitude.toFixed(5)}, ${confirmedPin.longitude.toFixed(5)}`;
    try {
      const [place] = await withTimeout(reversePlace(confirmedPin));
      if (place) label = [...new Set([place.name, place.street, place.district, place.city].filter(Boolean))].join(', ') || label;
    } catch { /* Coordinates still identify the delivery point when an address is unavailable. */ }
    if (current !== generation.current) return;
    onConfirm?.(confirmedPin, label);
    setExpanded(false);
    setBusy(false);
  }

  return <View style={[styles.card, { height: expanded ? Math.max(360, expandedHeight) : 290 }]}>
    <View style={expanded ? styles.expandedMap : StyleSheet.absoluteFill}>
      <MapView ref={map} key={expanded ? 'expanded' : `${destination.latitude}:${destination.longitude}`} style={StyleSheet.absoluteFill}
        initialRegion={{ ...destination, latitudeDelta: 0.018, longitudeDelta: 0.018 }}
        onMapReady={() => { if (expanded && !delivery && route.length > 1) map.current?.fitToCoordinates(route,{edgePadding:{top:70,right:45,bottom:45,left:45},animated:false}); }}
        scrollEnabled={expanded} zoomEnabled={expanded} rotateEnabled={false} pitchEnabled={false}
        onPress={expanded && delivery && !readOnly && !busy ? (event) => { setPin(event.nativeEvent.coordinate); setChosen(true); } : undefined}>
        <Marker identifier={delivery ? 'delivery-point' : 'car-pickup'} coordinate={destination} title={delivery ? 'Delivery point' : undefined} pinColor={colors.primaryBrandBlue}
          draggable={delivery && expanded && !readOnly && !busy} onDragEnd={(event) => { setPin(event.nativeEvent.coordinate); setChosen(true); }} />
        {expanded && origin && <Marker coordinate={origin} pinColor={colors.primaryBrandBlue} />}
        {expanded && !delivery && route.length > 1 && <Polyline coordinates={route} strokeColor={colors.primaryBrandBlue} strokeWidth={4} />}
      </MapView>
      {expanded && <Pressable accessibilityRole="button" accessibilityLabel="Collapse map" onPress={() => {
        generation.current += 1;
        setBusy(false);
        setExpanded(false);
      }} style={styles.collapse}>
        <Ionicons name="contract-outline" size={20} color={colors.textPrimary} />
      </Pressable>}
    </View>
    {!expanded && <View style={[styles.row, styles.floatingRow]}>
      <View style={styles.copy}><View style={styles.locationHeading}><Ionicons name="location-outline" size={15} color={colors.orange} /><Text style={styles.title}>{delivery ? 'Delivery location' : 'Pickup location'}</Text></View>
        <Text numberOfLines={1} ellipsizeMode="tail" style={styles.detail}>{delivery ? address || 'Choose location' : pickupLabel}</Text></View>
      <Pressable accessibilityRole="button" onPress={() => {
        if (expanded) { generation.current += 1; setBusy(false); setExpanded(false); }
        else { setPin(value ?? pickup); setChosen(!!value); setMessage(''); setExpanded(true); if (!delivery) void locate(); }
      }} style={styles.open}>
        <Ionicons name={expanded ? 'contract-outline' : 'expand-outline'} size={18} color={colors.white} />
        <Text style={styles.openText}>{expanded ? 'Close map' : delivery && value && !readOnly ? 'Change' : 'Open map'}</Text>
      </Pressable>
    </View>}
    {expanded && !(readOnly && delivery) && <View style={styles.actions}>
      {busy && <CircleLoader size={20} />}
      {!!message && <Text numberOfLines={2} style={styles.detail}>{message}</Text>}
      <View style={styles.actionRow}>
        <Pressable disabled={busy} onPress={() => {
          if (locationDenied) void Linking.openSettings().catch(() => setMessage('Open phone settings to enable location.'));
          else void locate();
        }} accessibilityRole="button" style={styles.action}><Text style={styles.link}>{busy ? 'Please wait…' : locationDenied ? 'Enable location' : delivery ? 'Use my location' : 'Refresh route'}</Text></Pressable>
        {delivery && <Pressable disabled={busy || !chosen} onPress={() => void confirm()} accessibilityRole="button" style={[styles.confirm, (busy || !chosen) && { opacity: 0.45 }]}><Text style={styles.confirmText}>Confirm location</Text></Pressable>}
      </View>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  card: { marginTop: 14, backgroundColor: colors.surfaceGray, borderRadius: 16, overflow: 'hidden' },
  expandedMap: { flex: 1, minHeight: 100, borderRadius: 18, overflow: 'hidden', margin: 6 },
  collapse: { position: 'absolute', top: 10, right: 10, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13 },
  floatingRow: { position: 'absolute', left: 10, right: 10, bottom: 10, backgroundColor: colors.white, borderRadius: 20, shadowColor: colors.primaryDark, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, ...androidShadow(3) },
  locationHeading: {flexDirection:'row',alignItems:'center',gap:5},
  copy: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.textPrimary },
  detail: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  open: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primaryBrandBlue, borderRadius: 22, paddingHorizontal: 12 },
  openText: { fontFamily: fonts.medium, fontSize: 12, color: colors.white },
  link: { fontFamily: fonts.medium, fontSize: 12, color: colors.primaryBrandBlue },
  actions: { flexShrink: 0, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.borderGray },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  action: { flex: 1, minHeight: 44, justifyContent: 'center' },
  confirm: { flex: 1.15, minHeight: 44, backgroundColor: colors.primaryBrandBlue, paddingHorizontal: 10, paddingVertical: 11, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  confirmText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.white, textAlign: 'center' },
});
