import type { ScrollViewInstance } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CarCardImage } from '../components/CarCardImage';
import { VehicleUploadSheet } from '../components/VehicleUploadSheet';
import { getVehicleDocumentAccess } from '../services/ownerVehicles';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppIcon } from '../components/AppIcon';
import { VehicleSpecSelector } from '../components/VehicleSpecSelector';
import { VehicleCatalogFields } from '../components/VehicleCatalogFields';
import { VehicleDropdown } from '../components/VehicleDropdown';
import { VehicleLocationPicker } from '../components/VehicleLocationPicker';
import { catalogImage, catalogModel, validCatalogSelection, vehiclePlaceholder, type CatalogSelection } from '../utils/vehicleCatalog';
import { VehicleDocumentFields, selectVehicleDocument } from '../components/VehicleDocumentFields';
import type { VehicleDocument } from '../types/vehicle';
import { BackButton } from '../components/BackButton';
import { CarSpecs } from '../components/CarSpecs';
import { CarPhotoGallery } from '../components/CarPhotoGallery';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CarRouteMap } from '../components/CarRouteMap';
import { MOCK_HOME_VEHICLES } from '../constants/mockVehicles';
import { useScreenBackNavigation } from '../hooks/useScreenBackNavigation';
import { colors, fonts, moneyText, statusText } from '../theme';
import type { FleetEdits, FleetItem } from '../types/fleet';

const money = (value: number) => `${value.toLocaleString('en-US')} XAF`;

export function OwnerVehicleDetailsScreen({ car, onBack, onSave }: {
  car: FleetItem; onBack: () => void; onSave: (edits: FleetEdits) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [draft, setDraft] = useState<FleetEdits & CatalogSelection>(car);
  const [rate, setRate] = useState('');
  const [mileage, setMileage] = useState('');
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const busy = useRef(false);
  const editSession = useRef(0);
  useEffect(() => { editSession.current += 1; return () => { editSession.current += 1; }; }, [editing]);
  const pickDocument = async (kind: VehicleDocument['kind'], label: string, source: 'photo' | 'file') => {
    if (busy.current) return;
    busy.current = true; setPicking(true); setError('');
    const session = editSession.current;
    try {
      const file = await selectVehicleDocument(kind, label, source);
      if (session === editSession.current && file) setDraft(current => ({
        ...current, documents: [...(current.documents ?? []).filter(doc => doc.kind !== kind), file],
      }));
    } catch (error) {
      if (session === editSession.current) setError(error instanceof Error ? error.message : 'Could not select a document. Try again.');
    } finally { busy.current = false; setPicking(false); }
  };
  const [error, setError] = useState('');
  const [mapActive, setMapActive] = useState(false);
  const [tab, setTab] = useState<'Details' | 'Gallery'>('Details');
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const back = () => { if (!busy.current) { editSession.current += 1; editing ? setEditing(false) : onBack(); } };
  const backHandlers = useScreenBackNavigation(back, true, !mapActive);
  const listing = MOCK_HOME_VEHICLES.find(item => item.id === car.id);
  const ownerPhotos = car.ownerPhotos ?? listing?.ownerPhotos;
  const gallery = ownerPhotos ?? [];
  const heroImage = tab === 'Gallery' ? gallery[selectedPhoto] ?? car.image : car.image;
  const specVehicle = {
    id: car.id, features: car.features, doors: car.doors,
    drivetrain: car.drivetrain, transmission: car.transmission === 'Not specified' ? undefined : car.transmission,
    fuelType: car.fuelType, airConditioning: car.airConditioning, seats: car.seats,
  };
  // This coordinate only centers the empty map; it is never shown as a phone report.
  const mapVehicle = listing ?? MOCK_HOME_VEHICLES[0];
  const openEdit = () => {
    setDraft(car); setRate(car.dailyRate?.toString() ?? '');
    setMileage(car.mileageKm?.toString() ?? ''); setCategoryOpen(false);
    setError(''); setEditing(true);
  };
  const save = async () => {
    if (busy.current || locationBusy) return;
    if (!validCatalogSelection(draft)) {
      setError('Choose a brand, model and year from the catalogue.'); return;
    }
    const model = catalogModel(draft.catalogModelId)!;
    if (!/^\d+$/.test(rate) || !Number.isSafeInteger(Number(rate)) || Number(rate) <= 0 || Number(rate) > 10000000) {
      setError('Enter a valid daily price in whole XAF.'); return;
    }
    if (car.submission && (!draft.registration?.trim() || !draft.pickup)) { setError('Enter the registration and confirm a pickup location.'); return; }
    if (car.submission && mileage && (!/^\d+$/.test(mileage) || Number(mileage) > 10000000)) { setError('Enter mileage between 0 and 10,000,000 km.'); return; }
    busy.current = true; setPicking(true); setError('');
    try { await onSave({ catalogModelId: model.id, modelYear: draft.modelYear,
      name: `${model.brand} ${model.model}`, year: String(draft.modelYear), image: catalogImage(model.id, draft.modelYear) ?? vehiclePlaceholder,
      dailyRate: Number(rate), seats: draft.seats, doors: draft.doors,
      registration: draft.registration, category: draft.category, mileageKm: mileage ? Number(mileage) : undefined, pickup: draft.pickup,
      drivetrain: draft.drivetrain, features: draft.features, documents: draft.documents,
      transmission: draft.transmission, fuelType: draft.fuelType,
      airConditioning: draft.airConditioning, status: draft.status });
    editSession.current += 1;
    setEditing(false);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save vehicle.'); }
    finally { busy.current = false; setPicking(false); }
  };
  const choices = (label: string, values: string[], selected: string | undefined, onSelect: (value: string) => void) => <View style={styles.field}>
    <Text style={styles.label}>{label}</Text><View style={styles.choices}>{values.map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: selected === value }} onPress={() => onSelect(value)} style={[styles.choice, selected === value && styles.selected]}><Text style={[styles.body, selected === value && styles.selectedText, label === 'Availability' && statusText]}>{value}</Text></Pressable>)}</View>
  </View>;
  const row = (label: string, value: string) => <View key={label} style={styles.row}><Text style={styles.muted}>{label}</Text><Text numberOfLines={label === 'Pickup' ? 1 : undefined} ellipsizeMode="tail" accessibilityLabel={value} style={[styles.value, value.includes('XAF') && moneyText, label === 'Availability' && statusText]}>{value}</Text></View>;
  return <SafeAreaView style={styles.screen} edges={['top', 'bottom']} {...backHandlers}>
    <StatusBar style="dark" />
    <View style={styles.header}>
      <BackButton accessibilityLabel={editing ? 'Cancel edits' : 'Back to fleet'} onPress={back} />
      <Text style={styles.headerTitle}>{editing ? 'Edit vehicle' : 'Vehicle details'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={editing ? 'Save vehicle changes' : 'Edit vehicle'} disabled={picking || locationBusy} onPress={editing ? save : openEdit} style={styles.editButton}><Text style={styles.link}>{picking ? 'Saving…' : editing ? 'Save' : 'Edit'}</Text></Pressable>
    </View>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {editing ? <ScrollView pointerEvents={picking ? 'none' : 'auto'} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
        <Text style={styles.title}>{car.name}</Text><Text style={styles.muted}>Update the information customers see on your listing.</Text>
        <VehicleCatalogFields value={draft} disabled={picking} onChange={selection => setDraft(current => ({ ...current, catalogBrand: selection.catalogBrand, catalogModelId: selection.catalogModelId, modelYear: selection.modelYear }))} />
        {car.submission && <>
          <VehicleDropdown label="Category" value={draft.category ?? ''} options={['Sedan', 'SUV', 'Hatchback', 'Coupe', 'Convertible', 'Pickup', 'Van', 'Other']} open={categoryOpen} onToggle={() => setCategoryOpen(value => !value)} onSelect={category => { setDraft(current => ({ ...current, category })); setCategoryOpen(false); }} />
          <View style={styles.field}><Text style={styles.label}>Registration number</Text><TextInput accessibilityLabel="Registration number" autoCapitalize="characters" maxLength={30} value={draft.registration ?? ''} onChangeText={registration => setDraft(current => ({ ...current, registration }))} style={styles.input} /></View>
          <View style={styles.field}><Text style={styles.label}>Mileage in km (optional)</Text><TextInput accessibilityLabel="Mileage in kilometres" keyboardType="number-pad" value={mileage} onChangeText={setMileage} style={styles.input} /></View>
        </>}
        <View style={styles.field}><Text style={styles.label}>Daily price (XAF)</Text><TextInput accessibilityLabel="Daily price in XAF" keyboardType="number-pad" value={rate} onChangeText={setRate} style={[styles.input, moneyText]} /></View>
        <VehicleSpecSelector value={draft} onChange={value => setDraft(current => ({ ...current, ...value, transmission: value.transmission ?? 'Not specified' }))} />
        {car.submission ? <>
          <Text style={styles.heading}>Pickup location</Text>
          <View style={{ height: 420 }}><VehicleLocationPicker value={draft.pickup} disabled={picking} onBusyChange={setLocationBusy} onChange={pickup => setDraft(current => ({ ...current, pickup }))} /></View>
          <Text style={styles.note}>{car.submission.status === 'verified' ? 'Changes also update your customer listing.' : 'Uploaded photos and documents stay attached. This vehicle remains pending verification after submission.'}</Text>
        </> : <><Text style={styles.heading}>Vehicle documents</Text><VehicleDocumentFields documents={draft.documents ?? []} busy={picking} includeIdentity={(car.documents ?? []).some(doc => doc.kind === 'other')} onPick={pickDocument} onRemove={id => setDraft(current => ({ ...current, documents: current.documents?.filter(doc => doc.id !== id) }))} /></>}
        {car.submission ? car.submission.status !== 'verified' && <Text style={styles.note}>Availability is managed by the verification process.</Text> : car.status === 'Rented' ? <Text style={styles.note}>Availability is managed by the active rental.</Text> : choices('Availability', ['Available', 'Maintenance'], draft.status, value => setDraft({ ...draft, status: value as 'Available' | 'Maintenance' }))}
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Pressable accessibilityRole="button" disabled={picking || locationBusy} onPress={save} style={[styles.save, (picking || locationBusy) && { opacity: 0.5 }]}><Text style={styles.saveText}>Save changes</Text></Pressable>
      </ScrollView> : <ScrollView ref={scrollRef} scrollEnabled={!mapActive} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {heroImage ? <CarCardImage source={heroImage} style={{ height: 270, marginVertical: 0 }} /> : <View style={[styles.hero, styles.placeholder]}><AppIcon name="vehicle" size={64} /><Text style={styles.muted}>Vehicle photo pending</Text></View>}
        <View style={styles.sheet}>
          <View style={styles.identity}><Text style={[styles.badge, car.status === 'Available' && styles.availableBadge, (car.status === 'Maintenance' || car.status === 'Pending verification') && styles.attentionBadge]}>{car.status}</Text>{car.rating !== undefined && <View style={styles.rating}><Ionicons name="star" size={16} color={colors.orange} /><Text style={styles.ratingValue}>{car.rating.toFixed(1)}</Text></View>}</View>
          <Text style={styles.title}>{car.name}</Text><Text style={styles.muted}>{[car.year, car.category, car.registration].filter(Boolean).join(' · ')}</Text>
          {car.submission?.status === 'uploading' && <Pressable accessibilityRole="button" onPress={() => setResuming(true)} style={styles.save}><Text style={styles.saveText}>Continue upload</Text></Pressable>}
          <Text style={styles.price}>{car.dailyRate === undefined ? 'Daily price not set' : money(car.dailyRate)}{car.dailyRate !== undefined && <Text style={styles.perDay}> / day</Text>}</Text>
          <View style={styles.tabs}>{(['Details', 'Gallery'] as const).map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: tab === value }} onPress={() => setTab(value)} style={[styles.tab, tab === value && styles.activeTab]}><Text style={[styles.tabText, tab === value && styles.activeTabText]}>{value}</Text></Pressable>)}</View>
          {tab === 'Gallery' ? <CarPhotoGallery textColor={colors.primaryDark} photos={gallery} carName={car.name} selected={selectedPhoto} onSelect={index => { setSelectedPhoto(index); scrollRef.current?.scrollTo({ y: 0, animated: true }); }} /> : <>
          <CarSpecs vehicle={specVehicle} textColor={colors.primaryDark} />
          <Text style={styles.heading}>Rental settings</Text>
          <View style={styles.surface}>{row('Availability', car.status)}{row('Pickup', car.submission?.pickup?.address ?? listing?.rentalTerms?.pickupLocation ?? 'Not specified')}{row('Security deposit', listing?.rentalTerms ? money(listing.rentalTerms.depositXaf) : 'Not specified')}</View>
          <Text style={styles.heading}>Vehicle documents</Text>
          {car.documents?.length ? <View style={styles.surface}>{car.documents.map(document => <Pressable key={document.id} accessibilityRole="button" disabled={!car.submission} onPress={async () => { try { const access = await getVehicleDocumentAccess(car.id, document.id); await Linking.openURL(access.url); } catch { setError('Could not open the document. Please try again.'); } }} style={[styles.row, { alignItems: 'center' }]}>{(document.mimeType === 'application/pdf' || document.fileName?.toLowerCase().endsWith('.pdf')) ? <Image source={require('../../assets/images/pdf-icon.png')} resizeMode="contain" style={{ width: 28, height: 34 }} /> : <AppIcon name="documents" size={26} color={colors.primaryBrandBlue} />}<Text style={[styles.body, styles.flex]}>{document.name}</Text><Text style={[styles.link, statusText]}>{document.status}</Text></Pressable>)}</View> : <Text style={styles.muted}>No documents added yet.</Text>}
          <Text style={styles.heading}>Vehicle summary</Text>
          <View style={styles.summary}><View style={styles.flex}><Text style={styles.muted}>Bookings</Text><Text style={[styles.total, styles.bookingTotal]}>{car.bookings}</Text></View><View style={styles.flex}><Text style={styles.muted}>Total earnings</Text><Text style={[styles.total, moneyText, styles.earningsTotal]}>{car.earnings.toLocaleString('en-US')} <Text style={styles.summaryCurrency}>XAF</Text></Text></View></View>
          <Text style={styles.note}>{car.status === 'Rented' ? 'This vehicle has an active rental.' : 'No rental is currently in progress.'}</Text>
          <Text style={styles.heading}>Last known location</Text>
          <Text style={styles.body}>Renter phone location</Text><Text style={styles.note}>Sharing: {car.status === 'Rented' ? 'No report received' : 'Inactive'} · Last updated: Not available</Text>
          <View style={styles.map}><CarRouteMap destination={mapVehicle.coordinate} origin={mapVehicle.coordinate} vehicle={mapVehicle} onInteractionChange={setMapActive} locationOnly={{ available: false, title: 'No location reported', detail: 'A shared phone location will appear here.', markerLabel: 'Last phone location' }} /></View>
          <Text style={styles.note}>A renter’s shared phone location may differ from the car’s location.</Text>
          </>}
        </View>
      </ScrollView>}
    </KeyboardAvoidingView>
    {!!error && !editing && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {resuming && car.submission && <VehicleUploadSheet initial={car.submission} onClose={() => setResuming(false)} />}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  summaryCurrency: { fontFamily: fonts.medium, fontSize: 12, color: colors.textSecondary },
  tabs: { flexDirection: 'row', gap: 8, marginTop: 24, marginBottom: 24 },
  tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: colors.backgroundLight },
  activeTab: { backgroundColor: colors.surfaceGray },
  tabText: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  activeTabText: { fontFamily: fonts.semiBold, color: colors.primaryBrandBlue },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ratingValue: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.primaryDark },
  availableBadge: { backgroundColor: colors.success + '14', color: colors.success },
  attentionBadge: { backgroundColor: colors.orange + '14', color: colors.orange },
  perDay: { fontFamily: fonts.medium, fontSize: 14, color: colors.orange },
  bookingTotal: { color: colors.orange },
  earningsTotal: { color: colors.success },
  screen: { flex: 1, backgroundColor: colors.backgroundLight }, flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 }, headerTitle: { fontFamily: fonts.semiBold, fontWeight: '600', fontSize: 19, color: colors.primaryDark }, iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }, editButton: { padding: 12 },
  content: { paddingBottom: 16 }, hero: { width: '100%', height: 230 }, placeholder: { alignItems: 'center', justifyContent: 'center', gap: 15 }, sheet: { backgroundColor: colors.white, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 22 }, identity: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }, badge: { backgroundColor: '#EDF2FF', color: colors.primaryBrandBlue, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7, fontSize: 13, ...statusText },
  title: { fontFamily: fonts.bold, fontWeight: '700', fontSize: 25, color: colors.primaryDark, marginBottom: 7 }, price: { fontSize: 20, color: colors.primaryBrandBlue, marginTop: 16,  ...moneyText }, heading: { fontFamily: fonts.semiBold, fontWeight: '600', fontSize: 19, color: colors.primaryDark, marginTop: 30, marginBottom: 14 }, body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 23, color: colors.primaryDark }, muted: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.textSecondary }, note: { fontSize: 14, lineHeight: 22, color: colors.textSecondary, marginTop: 12 }, link: { fontSize: 15, fontWeight: '600', color: colors.primaryBrandBlue },
  surface: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 4, backgroundColor: colors.backgroundLight }, row: { flexDirection: 'row', justifyContent: 'space-between', gap: 18, paddingVertical: 13 }, value: { flex: 1, textAlign: 'right', fontSize: 15, fontWeight: '500', color: colors.primaryDark }, photo: { width: 170, height: 125, borderRadius: 16, marginRight: 12 }, summary: { flexDirection: 'row', gap: 20, backgroundColor: colors.backgroundLight, padding: 20, borderRadius: 20 }, total: { fontSize: 20, fontWeight: '700', color: colors.primaryBrandBlue, marginTop: 10 }, map: { marginTop: 18 },
  form: { padding: 22, paddingBottom: 40 }, field: { marginTop: 24 }, label: { fontSize: 16, fontWeight: '600', color: colors.primaryDark, marginBottom: 10 }, input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.borderGray, borderRadius: 15, padding: 14, fontSize: 16, color: colors.primaryDark }, descriptionInput: { minHeight: 120, textAlignVertical: 'top' }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, choice: { paddingVertical: 10, paddingHorizontal: 15, borderRadius: 22, backgroundColor: colors.backgroundLight }, selected: { backgroundColor: colors.surfaceGray }, selectedText: { color: colors.primaryBrandBlue, fontWeight: '600' }, error: { color: colors.error, marginTop: 18, fontSize: 14 }, save: { backgroundColor: colors.primaryBrandBlue, borderRadius: 28, alignItems: 'center', padding: 17, marginTop: 28 }, saveText: { color: colors.white, fontWeight: '600', fontSize: 16 },
});
