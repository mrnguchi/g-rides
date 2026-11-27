import type { ScrollViewInstance } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { Image, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VehicleSpecSelector, type VehicleSpecSelection } from './VehicleSpecSelector';
import { VehicleDocumentFields, selectVehicleDocument } from './VehicleDocumentFields';
import * as ImagePicker from 'expo-image-picker';
import { VehicleLocationPicker, type VehiclePickup } from './VehicleLocationPicker';
import { AppIcon } from './AppIcon';
import { VehicleDropdown } from './VehicleDropdown';
import { VehicleCatalogFields } from './VehicleCatalogFields';
import { catalogImage, catalogModel, validCatalogSelection, vehiclePlaceholder, type CatalogSelection } from '../utils/vehicleCatalog';
import { colors, statusText } from '../theme';
import type { VehicleFormValues } from './VehicleFormSheet';
import type { VehicleDocument, VehiclePhoto } from '../types/vehicle';

const docs = [
  { kind: 'registration', label: 'Carte grise', hint: 'Vehicle registration document' },
  { kind: 'insurance', label: 'Insurance certificate', hint: 'Proof of vehicle insurance' },
  { kind: 'roadworthiness', label: 'Visite technique', hint: 'Technical inspection certificate' },
  { kind: 'other', label: 'National ID or passport', hint: 'Choose either identity document' },
] as const;
const maxBytes = 10 * 1024 * 1024;

export function OwnerVehicleFormSheet({ visible, onClose, onSave }: { visible: boolean; onClose: () => void; onSave: (values: VehicleFormValues, onProgress?: (message: string) => void) => void | Promise<void> }) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const session = useRef(0);
  const busy = useRef(false);
  const [dailyRate, setDailyRate] = useState('');
  const [pickup, setPickup] = useState<VehiclePickup>();
  const [locationBusy, setLocationBusy] = useState(false);
  const [step, setStep] = useState(1);
  const [open, setOpen] = useState<string>();
  const [selection, setSelection] = useState<CatalogSelection>({});
  const [category, setCategory] = useState('');
  const [registration, setRegistration] = useState(''); const [mileage, setMileage] = useState('');
  const [specs, setSpecs] = useState<VehicleSpecSelection>({});
  const [files, setFiles] = useState<Record<string, VehicleDocument>>({});
  const [photos, setPhotos] = useState<VehiclePhoto[]>([]);
  const [preview, setPreview] = useState<VehiclePhoto>();
  const [error, setError] = useState(''); const [picking, setPicking] = useState(false);
  const [progress, setProgress] = useState('');
  useEffect(() => {
    session.current += 1;
    if (visible) { setPhotos([]); setPreview(undefined); }
    if (visible) { setStep(1); setDailyRate(''); setPickup(undefined); setLocationBusy(false); setOpen(undefined); setSelection({}); setCategory(''); setRegistration(''); setMileage(''); setSpecs({}); setFiles({}); setError(''); }
    return () => { session.current += 1; };
  }, [visible]);
  const goStep = (value: number) => { setOpen(undefined); setError(''); setStep(value); scroll.current?.scrollTo({ y: 0, animated: false }); };
  const back = () => { if (picking) return; if (preview) setPreview(undefined); else if (open) setOpen(undefined); else if (step > 1) goStep(step - 1); else onClose(); };
  const pickPhotos = async () => {
    if (busy.current || photos.length >= 10) return;
    Keyboard.dismiss(); setOpen(undefined);
    busy.current = true; setPicking(true); setError('');
    const currentSession = session.current;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 10 - photos.length, quality: 0.85 });
      if (currentSession !== session.current || result.canceled) return;
      let skipped = 0;
      const additions: VehiclePhoto[] = [];
      for (const asset of result.assets) {
        if (!asset.uri || (asset.fileSize !== undefined && (asset.fileSize <= 0 || asset.fileSize > maxBytes))) { skipped++; continue; }
        if ([...photos, ...additions].some(photo => (asset.assetId && photo.assetId === asset.assetId) || photo.uri === asset.uri)) continue;
        additions.push({ id: `photo-${Date.now()}-${additions.length}`, uri: asset.uri, assetId: asset.assetId ?? undefined, fileName: asset.fileName ?? undefined, sizeBytes: asset.fileSize });
      }
      if (photos.length + additions.length > 10) skipped += photos.length + additions.length - 10;
      setPhotos(current => [...current, ...additions].slice(0, 10));
      if (skipped) setError('Some photos could not be added. Choose up to 10 photos, no larger than 10 MB each.');
    } catch { if (currentSession === session.current) setError('Could not open your photos. Please check photo access in Settings and try again.'); }
    finally { busy.current = false; setPicking(false); }
  };
  const pick = async (kind: VehicleDocument['kind'], label: string, source: 'photo' | 'file') => {
    if (busy.current) return;
    Keyboard.dismiss(); busy.current = true; setPicking(true); setError('');
    const currentSession = session.current;
    try {
      const file = await selectVehicleDocument(kind, label, source);
      if (currentSession === session.current && file) setFiles(current => ({ ...current, [kind]: file }));
    } catch (error) {
      if (currentSession === session.current) setError(error instanceof Error ? error.message : 'Could not select a document. Try again.');
    } finally { busy.current = false; setPicking(false); }
  };
  const submit = async () => {
    if (picking || locationBusy) return;
    if (step === 1) {
      if (!validCatalogSelection(selection) || !category || !registration.trim()) { setError('Choose your brand, model and year, then complete the vehicle details.'); return; }
      if (mileage && (!/^\d+$/.test(mileage) || !Number.isSafeInteger(Number(mileage)))) { setError('Mileage must be a whole, non-negative number.'); return; }
      if (!/^\d+$/.test(dailyRate) || Number(dailyRate) < 1 || Number(dailyRate) > 10000000) { setError('Enter a daily price between 1 and 10,000,000 XAF.'); return; }
      if (!photos.length) { setError('Add at least one photo of your car before continuing.'); return; }
      goStep(2); return;
    }
    if (docs.some(doc => !files[doc.kind])) { setError('Attach all four documents to submit your vehicle.'); return; }
    if (step === 2) { Keyboard.dismiss(); goStep(3); return; }
    if (!pickup) { setError('Confirm a pickup location before submitting.'); return; }
    const car = catalogModel(selection.catalogModelId);
    if (!car || !validCatalogSelection(selection)) { setError('Choose a valid vehicle from the catalogue.'); return; }
    if (busy.current) return;
    busy.current = true; setPicking(true); setError(''); setProgress('Saving vehicle…');
    try {
      await onSave({ dailyRate: Number(dailyRate), pickup, catalogModelId: car.id, image: catalogImage(car.id, selection.modelYear) ?? vehiclePlaceholder, make: car.brand, model: car.model, year: selection.modelYear!, category, registrationNumber: registration.trim().toUpperCase(), mileageKm: mileage ? Number(mileage) : undefined, ...specs, fuelType: (specs.fuelType?.toLowerCase() ?? 'unknown') as VehicleFormValues['fuelType'], transmission: (specs.transmission?.toLowerCase() ?? 'unknown') as VehicleFormValues['transmission'], relationship: 'fleet', documents: docs.map(doc => files[doc.kind]), ownerPhotos: photos }, setProgress);
    } catch (error) { setError(error instanceof Error ? error.message : 'Upload interrupted. Try again, or continue from your fleet.'); }
    finally { busy.current = false; setPicking(false); setProgress(''); }
  };
  const dropdown = (label: string, value: string, options: string[], select: (value: string) => void, disabled = false) => <VehicleDropdown label={label} value={value} options={options} disabled={disabled} open={open === label} onToggle={() => setOpen(current => current === label ? undefined : label)} onSelect={value => { select(value); setOpen(undefined); setError(''); }} />;
  const input = (label: string, value: string, change: (value: string) => void, numeric = false) => <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={change} keyboardType={numeric ? 'number-pad' : 'default'} autoCapitalize="characters" style={styles.input} placeholderTextColor={colors.textSecondary} placeholder={numeric ? '0' : label} /></View>;
  return <Modal transparent visible={visible} animationType="slide" onRequestClose={back}>
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close add vehicle" onPress={() => { if (!picking) onClose(); }} style={styles.backdrop} />
      <View accessibilityViewIsModal={!preview} accessibilityElementsHidden={!!preview} importantForAccessibility={preview ? 'no-hide-descendants' : 'auto'} style={[styles.sheet, { height: '90%', maxHeight: '92%', paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.handle} />
        <View style={styles.header}><View style={styles.flex}><Text style={styles.title}>{step === 1 ? 'Add a vehicle' : step === 2 ? 'Documents' : 'Vehicle location'}</Text><Text style={styles.subtitle}>Step {step} of 3 · {step === 1 ? 'Details & pricing' : step === 2 ? 'Supporting documents' : 'Set your pickup point'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Close add vehicle" disabled={picking} onPress={onClose} style={styles.close}><AppIcon name="close" size={26} /></Pressable></View>
        <View style={styles.progress}><View style={[styles.progressPart, styles.progressActive]} /><View style={[styles.progressPart, step >= 2 && styles.progressActive]} /><View style={[styles.progressPart, step === 3 && styles.progressActive]} /></View>
        {step === 3 ? <View style={styles.mapContent}><VehicleLocationPicker value={pickup} onChange={setPickup} onBusyChange={setLocationBusy} disabled={picking} /></View> : <ScrollView style={styles.flex} ref={scroll} pointerEvents={picking ? 'none' : 'auto'} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          {step === 1 ? <>
            <Text style={styles.copy}>Tell us about the car you want to add to your fleet.</Text>
            <VehicleCatalogFields key={String(visible)} value={selection} disabled={picking} onChange={value => { setSelection(value); setError(''); setOpen(undefined); }} />
            {dropdown('Category', category, ['Sedan', 'SUV', 'Hatchback', 'Coupe', 'Convertible', 'Pickup', 'Van', 'Other'], setCategory)}
            {input('Registration number', registration, setRegistration)}
            {input('Price per day (XAF)', dailyRate, setDailyRate, true)}
            {input('Mileage in km (optional)', mileage, setMileage, true)}
            <VehicleSpecSelector value={specs} onChange={setSpecs} />
            <View style={[styles.document, styles.photoSection]}>
              <View style={styles.documentTop}><View style={styles.headerIcon}><AppIcon name="vehicle" size={26} color={colors.primaryBrandBlue} /></View><View style={styles.flex}><Text style={styles.documentTitle}>Car photos</Text><Text style={styles.subtitle}>Show the exterior, interior and key details.</Text></View><Text style={styles.photoCount}>{photos.length}/10</Text></View>
              <Text style={styles.photoHint}>Add 1–10 photos, up to 10 MB each. Tap a thumbnail to preview.</Text>
              {!!photos.length && <View style={styles.gallery}>{photos.map((photo, index) => <View key={photo.id} style={styles.thumbnailCard}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Preview car photo ${index + 1}`} onPress={() => { Keyboard.dismiss(); setPreview(photo); }} style={styles.thumbnailButton}><Image source={{ uri: photo.uri }} resizeMode="cover" style={styles.thumbnail} /></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove car photo ${index + 1}`} disabled={picking} onPress={() => { setPhotos(current => current.filter(item => item.id !== photo.id)); setError(''); }} style={styles.removePhoto}><AppIcon name="close" size={16} color={colors.white} /></Pressable>
              </View>)}</View>}
              <Pressable accessibilityRole="button" accessibilityLabel="Add car photos" disabled={picking || photos.length >= 10} onPress={pickPhotos} style={[styles.choose, styles.addPhotos, (picking || photos.length >= 10) && { opacity: 0.5 }]}><AppIcon name="plus" size={18} color={colors.primaryBrandBlue} /><Text style={[styles.link, photos.length >= 10 && statusText]}>{photos.length >= 10 ? '10 photos selected' : 'Add photos'}</Text></Pressable>
            </View>
          </> : <>
            <VehicleDocumentFields includeIdentity documents={Object.values(files)} busy={picking} onPick={pick} onRemove={id => setFiles(current => Object.fromEntries(Object.entries(current).filter(([, file]) => file.id !== id)))} />
            <Text style={styles.copy}>Your vehicle will appear as pending verification after submission.</Text>
          </>}
        </ScrollView>}
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <View style={styles.footer}><Pressable accessibilityRole="button" disabled={picking} onPress={step === 1 ? onClose : () => goStep(step - 1)} style={styles.secondary}><Text style={styles.secondaryText}>{step === 1 ? 'Cancel' : 'Back'}</Text></Pressable><Pressable accessibilityRole="button" disabled={picking || locationBusy} onPress={submit} style={[styles.primary, picking && { opacity: 0.5 }]}><Text style={styles.primaryText}>{progress || (step < 3 ? 'Next step' : 'Submit vehicle')}</Text><AppIcon name="arrowForward" size={19} color={colors.white} /></Pressable></View>
      </View>
      {preview && <View accessibilityViewIsModal style={[styles.preview, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.previewHeader}><Text style={styles.previewTitle}>Photo {photos.findIndex(photo => photo.id === preview.id) + 1} of {photos.length}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close photo preview" onPress={() => setPreview(undefined)} style={styles.previewClose}><AppIcon name="close" size={23} color={colors.white} /></Pressable></View>
        <Image accessibilityLabel="Selected car photo" source={{ uri: preview.uri }} resizeMode="contain" style={styles.previewImage} />
        <Pressable accessibilityRole="button" onPress={() => { setPhotos(current => current.filter(photo => photo.id !== preview.id)); setPreview(undefined); setError(''); }} style={styles.previewRemove}><Text style={styles.previewTitle}>Remove photo</Text></Pressable>
      </View>}
    </KeyboardAvoidingView>
  </Modal>;
}

const styles = StyleSheet.create({
  mapContent: { flex: 1, paddingHorizontal: 22, paddingBottom: 8 },
  photoSection: { marginTop: 24 }, photoCount: { color: colors.primaryBrandBlue, fontSize: 13, ...statusText }, photoHint: { color: colors.textSecondary, fontSize: 13, lineHeight: 21, marginTop: 14 }, gallery: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginTop: 16 }, thumbnailCard: { width: '48%', aspectRatio: 1.25, borderRadius: 14, backgroundColor: colors.surfaceGray }, thumbnailButton: { flex: 1, borderRadius: 14, overflow: 'hidden' }, thumbnail: { width: '100%', height: '100%' }, removePhoto: { position: 'absolute', top: 2, right: 2, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(15,23,42,0.75)', alignItems: 'center', justifyContent: 'center' }, addPhotos: { alignSelf: 'flex-start', marginTop: 16 }, preview: { ...StyleSheet.absoluteFill, backgroundColor: colors.primaryDark, paddingHorizontal: 20 }, previewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, previewTitle: { fontSize: 15, fontWeight: '600', color: colors.white }, previewClose: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }, previewImage: { flex: 1, width: '100%', marginVertical: 20 }, previewRemove: { alignSelf: 'center', paddingHorizontal: 24, minHeight: 48, justifyContent: 'center', borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.12)' },
  root: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,23,42,0.45)' }, sheet: { backgroundColor: colors.white, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingTop: 12 }, handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderGray, marginBottom: 18 }, header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 22 }, headerIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: '#EDF2FF', alignItems: 'center', justifyContent: 'center' }, flex: { flex: 1 }, title: { fontSize: 21, fontWeight: '700', color: colors.textPrimary }, subtitle: { fontSize: 13, lineHeight: 20, color: colors.textSecondary, marginTop: 4, ...statusText }, close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.backgroundLight, alignItems: 'center', justifyContent: 'center' }, progress: { flexDirection: 'row', gap: 8, marginHorizontal: 22, marginVertical: 20 }, progressPart: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.surfaceGray }, progressActive: { backgroundColor: colors.primaryBrandBlue }, content: { paddingHorizontal: 22, paddingBottom: 22 }, copy: { fontSize: 14, lineHeight: 22, color: colors.textSecondary }, field: { marginTop: 18 }, label: { fontSize: 14, fontWeight: '600', color: colors.textPrimary, marginBottom: 9 }, input: { minHeight: 52, borderWidth: 1, borderColor: colors.borderGray, borderRadius: 16, backgroundColor: colors.backgroundLight, paddingHorizontal: 15, fontSize: 15, color: colors.textPrimary },
  document: { backgroundColor: colors.backgroundLight, borderRadius: 20, padding: 16, marginVertical: 10 }, documentTop: { flexDirection: 'row', alignItems: 'center', gap: 12 }, pdf: { width: 38, height: 44 }, documentTitle: { fontSize: 16, fontWeight: '600', color: colors.textPrimary }, fileInfo: { paddingTop: 12 }, fileName: { fontSize: 14, color: colors.textPrimary }, documentActions: { flexDirection: 'row', gap: 10, marginTop: 12 }, choose: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#E7EEFF', borderRadius: 22, paddingHorizontal: 14 }, link: { color: colors.primaryBrandBlue, fontSize: 13, fontWeight: '600' }, remove: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }, removeText: { color: colors.textSecondary, fontSize: 13 }, error: { color: colors.error, fontSize: 13, lineHeight: 20, paddingHorizontal: 22, paddingBottom: 10 }, footer: { flexDirection: 'row', gap: 12, paddingHorizontal: 22, paddingTop: 12 }, secondary: { paddingHorizontal: 22, minHeight: 50, borderRadius: 25, backgroundColor: colors.surfaceGray, justifyContent: 'center', alignItems: 'center' }, primary: { flex: 1, minHeight: 50, borderRadius: 25, backgroundColor: colors.primaryBrandBlue, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, primaryText: { color: colors.white, fontSize: 15, fontWeight: '600' }, secondaryText: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
});
