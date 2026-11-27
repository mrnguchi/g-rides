import { RentalRefreshControl, RentalRefreshIndicator } from '../components/RentalRefreshControl';
import { CarCardImage } from '../components/CarCardImage';
import { useRentals } from '../contexts/RentalContext';
import { listingVehicle } from '../services/rentals';
import { catalogImage, vehiclePlaceholder } from '../utils/vehicleCatalog';
import { ownerVehicleFleetItem } from '../services/ownerVehicles';
import { RentalSyncStatus } from '../components/RentalSyncStatus';
import { useEffect, useState, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../components/AppIcon';
import { MOCK_HOME_VEHICLES } from '../constants/mockVehicles';
import { colors, fonts, layout, moneyText, statusText } from '../theme';
import type { UserVehicle } from '../types/vehicle';
import type { FleetEdits, FleetItem, FleetStatus } from '../types/fleet';

const filters = ['All', 'Available', 'Reserved', 'Rented', 'Unavailable', 'Maintenance'] as const;
// Sample operational states; customer listing availability is not modified.
const sampleStates: FleetStatus[] = ['Available', 'Rented', 'Maintenance', 'Available'];
const sampleBookings = [18, 12, 9, 15];
const sampleEarnings = [450000, 324000, 252000, 675000];
const sampleFleet: FleetItem[] = MOCK_HOME_VEHICLES.map((car, index) => ({
  id: car.id, name: `${car.brand} ${car.model.replace(/\s*\b(19|20)\d{2}\b/, '')}`, year: car.model.match(/\b(19|20)\d{2}\b/)?.[0], image: car.image,
  dailyRate: car.pricePerDayXaf, transmission: car.transmission ?? 'Not specified', category: car.category === 'SUVs' ? 'SUV' : car.category === 'Sedans' ? 'Sedan' : car.category,
  seats: car.seats, rating: car.rating, status: sampleStates[index], bookings: sampleBookings[index], earnings: sampleEarnings[index],
  doors: car.doors, drivetrain: car.drivetrain, features: car.features, description: car.description, fuelType: car.fuelType, airConditioning: car.airConditioning,
}));
const money = (amount: number) => amount.toLocaleString('en-US');

export function OwnerFleetScreen({ navigation, onAddVehicle, savedVehicles, edits, onOpenVehicle }: { navigation: ReactNode; onAddVehicle: () => void; savedVehicles: UserVehicle[]; edits: Record<string, FleetEdits>; onOpenVehicle: (car: FleetItem) => void }) {
  const insets = useSafeAreaInsets();
  const { fleet, ownerRequests, ownerVehicles } = useRentals();
  const liveFleet: FleetItem[] = fleet.map(listing => {
    const car = listingVehicle(listing);
    const bookings = ownerRequests.filter(request => request.listingId === listing.id);
    const submission = ownerVehicles.find(vehicle => vehicle.id === listing.id);
    return { ...(submission ? ownerVehicleFleetItem(submission) : {}), id: listing.id, name: listing.title, catalogModelId: listing.catalog_model_id ?? undefined, modelYear: listing.model_year ?? undefined, year: listing.model_year ? String(listing.model_year) : undefined, image: car.image, dailyRate: car.pricePerDayXaf,
      transmission: car.transmission ?? 'Not specified', category: car.category, seats: car.seats,
      fuelType: car.fuelType, doors: car.doors, drivetrain: car.drivetrain, airConditioning: car.airConditioning, features: car.features,
      status: listing.availability === 'rented' ? 'Rented' : listing.availability === 'reserved' ? 'Reserved' : listing.availability === 'available' ? 'Available' : listing.status === 'published' ? 'Unavailable' : listing.status === 'draft' ? 'Pending verification' : 'Maintenance',
      bookings: bookings.length, earnings: bookings.filter(r => r.paymentState === 'paid').reduce((sum,r) => sum+r.pricing.rentalAmount+r.pricing.chauffeurAmount+r.pricing.deliveryAmount,0),
    };
  });
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<typeof filters[number]>('All');
  useEffect(() => { setQuery(''); setFilter('All'); }, [savedVehicles.length]);
  const items: FleetItem[] = [...savedVehicles.map(car => ({
    id: car.id, name: `${car.make} ${car.model}`, catalogModelId: car.catalogModelId, modelYear: car.year, year: String(car.year), image: catalogImage(car.catalogModelId, car.year) ?? car.image ?? vehiclePlaceholder, transmission: car.transmission === 'unknown' ? 'Not specified' : car.transmission.charAt(0).toUpperCase() + car.transmission.slice(1), category: car.category,
    status: 'Pending verification' as const, bookings: 0, earnings: 0, registration: car.registrationNumber,
    seats: car.seats, doors: car.doors, drivetrain: car.drivetrain, features: car.features, airConditioning: car.airConditioning, documents: car.documents, ownerPhotos: car.ownerPhotos?.map(photo => ({ uri: photo.uri })), fuelType: car.fuelType === 'unknown' ? undefined : car.fuelType.charAt(0).toUpperCase() + car.fuelType.slice(1),
  })), ...ownerVehicles.filter(vehicle => !fleet.some(listing => listing.id === vehicle.id)).map(ownerVehicleFleetItem), ...liveFleet];
  const matching = items.map(car => ({ ...car, ...edits[car.id], status: car.status })).filter(car => `${car.name} ${car.year ?? ''} ${car.registration ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  const visible = matching.filter(car => filter === 'All' || car.status === filter);
  const statusStyle = (status: FleetStatus) => status === 'Available' ? styles.available : status === 'Rented' ? styles.rented : styles.maintenance;
  return <View style={styles.screen}>
    <StatusBar style="dark" />
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerCopy}><Text style={styles.title}>My fleet</Text><Text style={styles.subtitle}>Your vehicles, all in one place.</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Add vehicle" onPress={onAddVehicle} style={styles.addButton}><AppIcon name="plus" size={25} color={colors.white} /></Pressable>
      </View>
      <View style={styles.search}><AppIcon name="discover" size={21} color={colors.textSecondary} /><TextInput accessibilityLabel="Search fleet" value={query} onChangeText={setQuery} placeholder="Search cars or registration" placeholderTextColor={colors.textSecondary} style={styles.input} returnKeyType="search" autoCorrect={false} /><View>{query.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={12}><AppIcon name="close" size={19} /></Pressable>}</View></View>
      <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{filters.map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: filter === value }} onPress={() => setFilter(value)} style={[styles.filter, filter === value && styles.selectedFilter]}><Text style={[styles.filterText, filter === value && styles.white]}>{value}  {matching.filter(car => value === 'All' || car.status === value).length}</Text></Pressable>)}</ScrollView></View>
      <FlatList refreshControl={<RentalRefreshControl />} alwaysBounceVertical ListFooterComponent={<RentalSyncStatus />} data={visible} keyExtractor={car => car.id} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.list, { paddingBottom: 120 + insets.bottom }]}
        ListHeaderComponent={<><RentalRefreshIndicator /><Text style={styles.resultCount}>{visible.length} {visible.length === 1 ? 'vehicle' : 'vehicles'}</Text></>}
        ListEmptyComponent={<View style={styles.empty}><AppIcon name="fleet" size={38} color={colors.primaryBrandBlue} /><Text style={styles.emptyTitle}>No vehicles found</Text><Text style={styles.subtitle}>Try another search or availability filter.</Text><Pressable accessibilityRole="button" onPress={() => { setQuery(''); setFilter('All'); }} style={styles.reset}><Text style={styles.link}>Show all vehicles</Text></Pressable></View>}
        renderItem={({ item: car }) => <Pressable accessibilityRole="button" accessibilityLabel={`${car.name}, ${car.status}. View vehicle details`} onPress={() => onOpenVehicle(car)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
          <View style={styles.cardTop}><View style={styles.carIdentity}><Text style={styles.carName}>{car.name}</Text><View style={styles.yearRow}>{car.year && <Text style={styles.year}>{car.year}</Text>}<Text style={[styles.badge, statusStyle(car.status)]}>{car.status}</Text></View></View><View style={styles.priceBlock}><Text style={styles.price}>{car.dailyRate === undefined ? 'Not set' : `${money(car.dailyRate)} XAF`}</Text><Text style={styles.perDay}>per day</Text></View></View>

          {car.image ? <CarCardImage source={car.image} /> : <View style={[styles.carImage, styles.imagePlaceholder]}><AppIcon name="vehicle" size={58} color={colors.textSecondary} /><Text style={styles.subtitle}>Vehicle photo pending</Text></View>}
          <View style={styles.ownerStats}><Text style={styles.statLabel}><Text style={[styles.statValue, { color: colors.orange }]}>{car.bookings}</Text> bookings</Text><Text style={styles.statLabel}>Earnings <Text style={[styles.statValue, moneyText, { color: colors.success }]}>{money(car.earnings)} XAF</Text></Text></View>
          <View style={styles.cardBottom}><View style={styles.specs}>{[['Transmission', car.transmission], ['Type', car.category], ['Seats', car.seats?.toString() ?? '—'], ['Rating', (car.rating ?? 0).toFixed(1)]].map(([label, value], index) => <View key={label} style={[styles.spec, index === 0 && styles.transmissionSpec, index > 0 && styles.specDivider]}><Text numberOfLines={1} style={styles.specLabel}>{label}</Text><View style={styles.specValueRow}>{label === 'Rating' && <Ionicons name="star" size={12} color={colors.orange} />}<Text numberOfLines={1} style={styles.specValue}>{value}</Text></View></View>)}</View><View style={styles.arrow}><AppIcon name="arrowUpRight" size={24} color={colors.white} strokeWidth={1.5} /></View></View>
        </Pressable>}
      />
    </SafeAreaView>
    {navigation}
  </View>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.backgroundLight }, safeArea: { flex: 1 }, header: { paddingHorizontal: layout.screenGutter, paddingTop: 20, paddingBottom: 22, flexDirection: 'row', alignItems: 'center', gap: 12 }, headerCopy: { flex: 1 },
  title: { fontFamily: fonts.bold, fontWeight: '700', fontSize: 28, color: colors.primaryDark }, subtitle: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.textSecondary }, addButton: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primaryBrandBlue, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: layout.screenGutter, backgroundColor: colors.white, borderRadius: 16, minHeight: 50, paddingHorizontal: 14 }, input: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.primaryDark },
  filters: { paddingHorizontal: layout.screenGutter, paddingVertical: 18, gap: 8 }, filter: { minHeight: 42, borderRadius: 22, backgroundColor: colors.white, justifyContent: 'center', paddingHorizontal: 15 }, selectedFilter: { backgroundColor: colors.primaryBrandBlue }, filterText: { fontFamily: fonts.medium, fontWeight: '500', fontSize: 13, color: colors.textSecondary }, white: { color: colors.white },
  list: { paddingHorizontal: layout.screenGutter }, resultCount: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary, marginBottom: 14 },
  card: { backgroundColor: '#F3F4F6', borderRadius: 22, marginBottom: 16, paddingTop: 18 }, cardTop: { paddingHorizontal: 18, flexDirection: 'row', gap: 12, justifyContent: 'space-between' }, carIdentity: { flex: 1 }, carName: { fontFamily: fonts.semiBold, fontWeight: '600', color: colors.primaryDark, fontSize: 17 }, year: { fontFamily: fonts.regular, fontSize: 15, color: colors.textSecondary, marginTop: 5 }, priceBlock: { alignItems: 'flex-end' }, price: { color: colors.primaryDark, fontSize: 15,  ...moneyText }, perDay: { fontFamily: fonts.regular, color: colors.orange, fontSize: 13, marginTop: 4 },
  yearRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 6 }, badge: { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 8, fontSize: 10, ...statusText }, available: { backgroundColor: colors.success + '14', color: colors.success }, rented: { backgroundColor: '#E5EDFC', color: colors.primaryBrandBlue }, maintenance: { backgroundColor: colors.orange + '14', color: colors.orange },
  carImage: { width: '100%', height: 215, marginVertical: 8 }, imagePlaceholder: { alignItems: 'center', justifyContent: 'center' }, ownerStats: { backgroundColor: colors.white, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 12, marginHorizontal: 18, marginBottom: 20, flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }, statLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary }, statValue: { fontFamily: fonts.semiBold, fontWeight: '600', fontSize: 13, color: colors.primaryDark },
  cardBottom: { flexDirection: 'row', alignItems: 'flex-end' }, specs: { flex: 1, flexDirection: 'row', paddingLeft: 12, paddingBottom: 18 }, spec: { flex: 1, paddingHorizontal: 5 }, transmissionSpec: { flex: 1.8 }, specDivider: { borderLeftWidth: 1, borderLeftColor: colors.borderGray }, specLabel: { fontFamily: fonts.regular, color: colors.textSecondary, fontSize: 11, marginBottom: 7 }, specValue: { fontFamily: fonts.medium, color: colors.primaryDark, fontSize: 13 }, arrow: { width: 46, height: 52, marginLeft: 5, borderTopLeftRadius: 17, borderBottomRightRadius: 22, backgroundColor: colors.primaryBrandBlue, alignItems: 'center', justifyContent: 'center' },
  specValueRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  pressed: { opacity: 0.75 }, empty: { alignItems: 'center', paddingVertical: 40, gap: 12 }, emptyTitle: { fontFamily: fonts.semiBold, fontSize: 18, color: colors.primaryDark }, reset: { minHeight: 44, justifyContent: 'center' }, link: { fontFamily: fonts.medium, fontSize: 14, color: colors.primaryBrandBlue },
  modalRoot: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,23,42,0.45)' }, panel: { maxHeight: '80%', backgroundColor: colors.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24 }, panelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }, panelTitle: { fontFamily: fonts.semiBold, fontSize: 21, color: colors.primaryDark }, close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.backgroundLight, alignItems: 'center', justifyContent: 'center' }, overviewBadge: { alignSelf: 'flex-start', borderRadius: 10, padding: 8, marginTop: 12, fontSize: 12, ...statusText }, overviewRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderGray }, overviewNote: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.textSecondary, marginTop: 18 },
});
