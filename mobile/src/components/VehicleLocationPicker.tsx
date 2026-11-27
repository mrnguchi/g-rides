import { searchPlaces, reversePlace } from '../services/openMapServices';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from './OpenMap';
import * as Location from 'expo-location';
import { AppIcon } from './AppIcon';
import { colors, fonts } from '../theme';
import { BONASSAMA_COORDINATE } from '../constants/mockVehicles';
import type { Coordinate } from '../types/location';

export type VehiclePickup = Coordinate & { address: string };
export function VehicleLocationPicker({ value, onChange, onBusyChange, disabled = false }: { value?: VehiclePickup; onChange: (value: VehiclePickup) => void; disabled?: boolean; onBusyChange?: (busy: boolean) => void }) {
  const map = useRef<MapView>(null);
  const generation = useRef(0);
  const [editing, setEditing] = useState(false);
  const [pin, setPin] = useState<Coordinate | undefined>(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { onBusyChange?.(busy || editing); return () => onBusyChange?.(false); }, [busy, editing, onBusyChange]);
  useEffect(() => () => { generation.current++; }, []);
  const bounded = async <T,>(operation: Promise<T>): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try { return await Promise.race([operation, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Location lookup timed out. Choose a point on the map.')), 15000); })]); }
    finally { if (timer) clearTimeout(timer); }
  };
  const commit = async (point: Coordinate, token: number) => {
    let address = `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`;
    try {
      const [place] = await bounded(reversePlace(point));
      const parts = place ? [...new Set([place.street, place.district, place.city, place.region].filter(Boolean))] : [];
      if (parts.length) address = parts.join(', ');
    } catch { /* Coordinates remain usable if address lookup is unavailable. */ }
    if (token !== generation.current) return;
    onChange({ latitude: point.latitude, longitude: point.longitude, address: address.slice(0, 200) }); setPin(point); setEditing(false);
    map.current?.animateToRegion({ ...point, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 350);
  };
  const useCurrent = async () => {
    if (busy || disabled) return;
    const token = ++generation.current;
    setBusy(true); setError('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error('Location access is off. You can still choose a point on the map.');
      const location = await bounded(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      if (token === generation.current) await commit(location.coords, token);
    } catch (e) { if (token === generation.current) setError(e instanceof Error ? e.message : 'Could not get your location. Choose a point on the map.'); }
    finally { if (token === generation.current) setBusy(false); }
  };
  const confirm = async () => {
    if (!pin || busy || disabled) return;
    const token = ++generation.current; setBusy(true); setError('');
    try { await commit(pin, token); } finally { if (token === generation.current) setBusy(false); }
  };
  return <View style={styles.root}>
    <View style={styles.card}>
      <MapView ref={map} style={StyleSheet.absoluteFill} initialRegion={{ ...(value ?? BONASSAMA_COORDINATE), latitudeDelta: 0.025, longitudeDelta: 0.025 }}
        scrollEnabled={editing && !busy && !disabled} zoomEnabled={editing && !busy && !disabled} rotateEnabled={false} pitchEnabled={false}
        onPress={event => { if (editing && !busy && !disabled) setPin(event.nativeEvent.coordinate); }}>
        {pin && <Marker coordinate={pin} draggable={editing && !busy && !disabled} onDragEnd={event => setPin(event.nativeEvent.coordinate)} />}
      </MapView>
      {editing ? <Pressable accessibilityLabel="Close map" disabled={busy || disabled} style={styles.close} onPress={() => { setPin(value); setEditing(false); }}><AppIcon name="close" size={22} color={colors.primaryBrandBlue} /></Pressable>
        : <View style={styles.floating}><View style={styles.copy}><Text style={styles.label}>Pickup location</Text><Text numberOfLines={2} style={styles.address}>{value?.address ?? 'Choose where renters collect the car'}</Text></View><Pressable disabled={busy || disabled} onPress={() => { setPin(value); setEditing(true); setError(''); }} style={styles.button}><Text style={styles.buttonText}>Open map</Text></Pressable></View>}
    </View>

    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <View style={styles.actions}><Pressable disabled={busy || disabled} onPress={() => void useCurrent()} style={styles.location}><Text style={styles.link}>{busy ? 'Locating…' : 'Use my location'}</Text></Pressable>
      {editing && <Pressable disabled={!pin || busy || disabled} onPress={() => void confirm()} style={[styles.button, (!pin || busy || disabled) && { opacity: 0.45 }]}><Text style={styles.buttonText}>Confirm location</Text></Pressable>}
    </View>
  </View>;
}
const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 280 }, card: { flex: 1, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.surfaceGray },
  floating: { position: 'absolute', left: 12, right: 12, bottom: 22, borderRadius: 18, backgroundColor: colors.white, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1 }, label: { fontFamily: fonts.semiBold, color: colors.primaryDark, fontSize: 14 }, address: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.textSecondary, marginTop: 4 },
  close: { position: 'absolute', top: 12, right: 12, backgroundColor: colors.white, borderRadius: 22, padding: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 12 }, location: { minHeight: 44, justifyContent: 'center', flexShrink: 1 }, link: { fontFamily: fonts.medium, color: colors.primaryBrandBlue, fontSize: 13 },
  button: { backgroundColor: colors.primaryBrandBlue, borderRadius: 22, paddingHorizontal: 15, minHeight: 42, justifyContent: 'center' }, buttonText: { fontFamily: fonts.medium, color: colors.white, fontSize: 12 },
  hint: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, marginTop: 8 }, error: { color: colors.error, fontSize: 12, marginTop: 8 },
});
