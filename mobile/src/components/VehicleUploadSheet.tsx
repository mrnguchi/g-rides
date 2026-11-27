import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { AppIcon } from './AppIcon';
import { selectVehicleDocument } from './VehicleDocumentFields';
import { finishOwnerVehicle, getOwnerVehicle, uploadVehicleFile, vehicleDocumentNames, type OwnerVehicle } from '../services/ownerVehicles';
import { useRentals } from '../contexts/RentalContext';
import { colors, fonts } from '../theme';
import type { VehicleDocument } from '../types/vehicle';

export function VehicleUploadSheet({ initial, onClose }: { initial: OwnerVehicle; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { rememberOwnerVehicle, userId } = useRentals();
  const [vehicle, setVehicle] = useState(initial);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState('');
  const busy = useRef(false);
  const slots = [...Array.from({ length: vehicle.photoCount }, (_, i) => `photo-${i}`), ...Object.keys(vehicleDocumentNames)];
  const missing = slots.filter(slot => !vehicle.files.some(file => file.slot === slot));
  const close = () => { if (!busy.current) onClose(); };
  const remember = (saved: OwnerVehicle) => { setVehicle(saved); rememberOwnerVehicle(saved, userId); };
  const choose = async (slot: string) => {
    if (busy.current) return;
    busy.current = true; setUploading(slot); setError('');
    try {
      // Refresh first: a previous timed-out request may already have uploaded it.
      const latest = await getOwnerVehicle(vehicle.id);
      remember(latest);
      if (latest.files.some(file => file.slot === slot)) return;
      let uri: string | undefined;
      if (slot.startsWith('photo-')) {
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
        if (!result.canceled) uri = result.assets[0]?.uri;
      } else {
        const document = await selectVehicleDocument(slot as VehicleDocument['kind'], vehicleDocumentNames[slot], 'file');
        uri = document?.uri;
      }
      if (uri) { await uploadVehicleFile(vehicle.id, slot, uri); remember(await getOwnerVehicle(vehicle.id)); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Upload interrupted. Try again.'); }
    finally { busy.current = false; setUploading(''); }
  };
  const submit = async () => {
    if (busy.current) return;
    busy.current = true; setUploading('submit'); setError('');
    try { remember(await finishOwnerVehicle(vehicle.id)); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not submit. Try again.'); }
    finally { busy.current = false; setUploading(''); }
  };
  return <Modal transparent animationType="slide" onRequestClose={close}>
    <View style={styles.root}>
      <Pressable accessibilityLabel="Close upload" onPress={close} style={styles.backdrop} />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
        <View style={styles.header}><Text style={styles.title}>Continue upload</Text><Pressable accessibilityLabel="Close upload" disabled={!!uploading} onPress={close}><AppIcon name="close" size={27} /></Pressable></View>
        <Text style={styles.copy}>Your vehicle and completed uploads are saved.</Text>
        <ScrollView contentContainerStyle={{ paddingVertical: 15 }}>
          {slots.map(slot => <Pressable key={slot} disabled={!!uploading || !missing.includes(slot)} onPress={() => void choose(slot)} style={styles.row}>
            <Text style={styles.label}>{slot.startsWith('photo-') ? `Car photo ${Number(slot.slice(6)) + 1}` : vehicleDocumentNames[slot]}</Text>
            <Text style={styles.link}>{uploading === slot ? 'Uploading…' : missing.includes(slot) ? 'Add' : 'Saved'}</Text>
          </Pressable>)}
        </ScrollView>
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Pressable disabled={missing.length > 0 || !!uploading} onPress={() => void submit()} style={[styles.button, (missing.length > 0 || !!uploading) && { opacity: 0.5 }]}><Text style={styles.buttonText}>{uploading === 'submit' ? 'Submitting…' : 'Submit vehicle'}</Text></Pressable>
      </View>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,23,42,0.45)' },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, maxHeight: '88%' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontFamily: fonts.semiBold, fontSize: 22, color: colors.primaryDark }, copy: { fontFamily: fonts.regular, color: colors.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, marginBottom: 8, borderRadius: 14, backgroundColor: colors.backgroundLight },
  label: { flex: 1, fontFamily: fonts.medium, color: colors.primaryDark }, link: { fontFamily: fonts.medium, color: colors.primaryBrandBlue },
  error: { color: colors.error, marginBottom: 12 }, button: { minHeight: 52, borderRadius: 26, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.primaryBrandBlue }, buttonText: { fontFamily: fonts.semiBold, color: colors.white },
});
