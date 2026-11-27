import { BookingProfilePhoto } from '../components/BookingProfilePhoto';
import { RentalRefreshControl, RentalRefreshIndicator } from '../components/RentalRefreshControl';
import { RentalHandoverCard } from '../components/RentalHandoverCard';
import { androidShadow } from '../theme/androidShadow';
import { RentalSyncStatus } from '../components/RentalSyncStatus';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, Image, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { CarCardImage } from '../components/CarCardImage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppIcon } from '../components/AppIcon';
import { BookingLocationCard } from '../components/BookingLocationCard';
import type { OwnerBooking, OwnerBookingStatus } from '../constants/mockOwnerBookings';
import { colors, fonts, layout, moneyText, statusText } from '../theme';

const filters = ['All', 'Requests', 'Upcoming', 'Ongoing', 'History'] as const;
type Filter = typeof filters[number];
const matches = (booking: OwnerBooking, filter: Filter) => filter === 'All' || (filter === 'Requests' ? booking.status === 'Requested' : filter === 'Upcoming' ? ['Confirmed', 'Awaiting payment'].includes(booking.status) : filter === 'Ongoing' ? booking.status === 'In progress' : ['Completed', 'Cancelled', 'Declined', 'Expired'].includes(booking.status));
const money = (amount: number) => `${amount.toLocaleString('en-US')} XAF`;
const date = (value: string, time = false) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(time ? { year: 'numeric', hour: '2-digit', minute: '2-digit' } : {}) });
const statusColor = (status: OwnerBookingStatus) => status === 'Completed' ? colors.success : status === 'Requested' ? colors.orange : ['Cancelled', 'Declined'].includes(status) ? colors.error : colors.primaryBrandBlue;

export function OwnerBookingsScreen({ navigation, bookings, onStatusChange, onMessage, initialBookingId }: {
  initialBookingId?: string;
  navigation: ReactNode; bookings: OwnerBooking[];
  onStatusChange: (id: string, status: 'Confirmed' | 'Declined') => Promise<void>;
  onMessage: (conversationId: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const sheetHeight = Math.min(790, height * 0.91, height - insets.top);
  const [filter, setFilter] = useState<Filter>('All');
  const [selectedId, setSelectedId] = useState<string | undefined>(initialBookingId);
  useEffect(() => { if (initialBookingId) setSelectedId(initialBookingId); }, [initialBookingId]);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const decide = async (id: string, status: 'Confirmed' | 'Declined') => {
    if (busy.current) return;
    busy.current = true; setSaving(true); setError('');
    try { await onStatusChange(id, status); setConfirmDecline(false); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to update this request.'); }
    finally { busy.current = false; setSaving(false); }
  };
  const selected = bookings.find(item => item.id === selectedId);
  const close = () => { setSelectedId(undefined); setConfirmDecline(false); };
  const drag = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 8 && gesture.dy > Math.abs(gesture.dx),
    onPanResponderRelease: (_, gesture) => { if (gesture.dy > 45 || gesture.vy > 0.7) close(); },
  }), []);
  const badge = (status: OwnerBookingStatus) => <Text style={[styles.badge, { color: statusColor(status), backgroundColor: `${statusColor(status)}10` }]}>{status === 'Requested' ? 'New request' : status}</Text>;
  const row = (label: string, value: string) => <View key={label} style={styles.detailRow}><Text style={styles.muted}>{label}</Text><Text style={[styles.detailValue, value.includes('XAF') && moneyText, label === 'Payment' && statusText]}>{value}</Text></View>;
  return <View style={styles.screen}>
    <StatusBar style="dark" />
    <SafeAreaView edges={['top']} style={styles.flex}>
      <View style={styles.header}><Text style={styles.title}>Bookings</Text><Text style={styles.subtitle}>Your requests, pickups and returns.</Text></View>
      <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{filters.map(value => <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: filter === value }} onPress={() => setFilter(value)} style={[styles.filter, filter === value && styles.activeFilter]}><Text style={[styles.filterText, filter === value && styles.white]}>{value}  {bookings.filter(item => matches(item, value)).length}</Text></Pressable>)}</ScrollView></View>
      <FlatList refreshControl={<RentalRefreshControl />} alwaysBounceVertical
        ListHeaderComponent={<><RentalRefreshIndicator /><RentalSyncStatus /></>} data={bookings.filter(item => matches(item, filter))} keyExtractor={item => item.id} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.list, { paddingBottom: 125 + insets.bottom }]}
        ListEmptyComponent={<View style={styles.empty}><View style={styles.emptyIcon}><AppIcon name="bookings" size={30} color={colors.primaryBrandBlue} /></View><Text style={styles.emptyTitle}>No {filter === 'All' ? 'bookings' : filter.toLowerCase()} yet</Text><Text style={styles.subtitle}>Bookings will appear here as your rentals progress.</Text></View>}
        renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`${item.vehicle.brand} ${item.vehicle.model}, ${item.renter}, ${item.status}. View booking`} onPress={() => { setSelectedId(item.id); setConfirmDecline(false); }} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
          <View style={styles.cardTop}><CarCardImage source={item.vehicle.image} style={{ width: 100, height: 84, marginVertical: 0 }} /><View style={styles.cardCopy}><Text style={styles.carName}>{item.vehicle.brand} {item.vehicle.model}</Text><Text style={styles.renter}>{item.renter}</Text><Text style={styles.dates}>{date(item.pickup)} – {date(item.returnAt)}</Text></View><AppIcon name="chevronRight" size={18} color={colors.textSecondary} /></View>
          <View style={styles.cardFooter}>{badge(item.status)}<Text style={styles.amount}>{money(item.vehicle.pricePerDayXaf * item.days)}</Text></View>
        </Pressable>} />
    </SafeAreaView>
    {navigation}
    <Modal transparent visible={!!selected} animationType="slide" onRequestClose={close}>
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdrop} accessibilityRole="button" accessibilityLabel="Close booking details" onPress={close} />
        <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20), height: sheetHeight }]}>
          <View style={styles.handleArea} {...drag.panHandlers}><View style={styles.handle} /></View>
          <View style={styles.sheetHeading}><Text style={styles.sheetTitle}>Booking details</Text><Pressable accessibilityRole="button" accessibilityLabel="Close booking details" onPress={close} style={styles.close}><AppIcon name="close" size={28} color={colors.textSecondary} /></Pressable></View>
          {selected && <>
            <ScrollView style={styles.flex} showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetContent}>
              <View style={styles.bookingHero}><CarCardImage source={selected.vehicle.image} style={{ width: 140, height: 112, marginVertical: 0 }} /><View style={[styles.flex, { minWidth: 0 }]}><Text numberOfLines={1} style={styles.carName}>{selected.vehicle.brand} {selected.vehicle.model}</Text><Text style={styles.reference}>#{selected.id}</Text>{badge(selected.status)}</View></View>
              <View style={styles.renterRow}><BookingProfilePhoto uri={selected.renterPhotoUrl} name={selected.renter} /><View style={styles.flex}><Text style={styles.reference}>Renter</Text><Text style={styles.carName}>{selected.renter}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={`Message ${selected.renter}`} onPress={() => { close(); onMessage(selected.id); }} style={styles.close}><AppIcon name="messages" size={23} color={colors.primaryBrandBlue} /></Pressable></View>
              <Text style={styles.sectionTitle}>Rental details</Text>
              <RentalHandoverCard key={`handover-${selected.id}`} rentalId={selected.id} role="owner" />
              <View style={styles.dateCards}>{[['Pickup', selected.pickup], ['Return', selected.returnAt]].map(([label, value]) => <View key={label} style={styles.dateCard}><Text style={styles.reference}>{label}</Text><Text style={styles.dateValue}>{date(value)}</Text><Text style={styles.reference}>{new Date(value).getFullYear()} · {new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</Text></View>)}</View>
              <View style={styles.group}>{row('Duration', `${selected.days} ${selected.days === 1 ? 'day' : 'days'}`)}{row('Handover', selected.pickupType)}{row('Driving option', selected.drivingOption === 'chauffeur' ? 'With driver' : selected.drivingOption === 'selfDrive' ? 'Self drive' : 'Not specified')}</View>
              {!!selected.message && <View style={styles.group}><Text style={styles.sectionTitle}>Renter’s note</Text><Text style={styles.muted}>{selected.message}</Text></View>}
              <Text style={styles.sectionTitle}>Payment summary</Text>
              <View style={styles.group}>{row('Daily rate', money(selected.vehicle.pricePerDayXaf))}{row('Rental total', money(selected.vehicle.pricePerDayXaf * selected.days))}{row('Payment', selected.payment)}{row('Refundable deposit', money(selected.vehicle.rentalTerms?.depositXaf ?? 0))}</View>
              <Text style={styles.note}>The refundable deposit is separate from the rental total.</Text>
              {selected.status === 'Confirmed' && <Text style={styles.note}>Confirm pickup arrangements with the renter before the rental begins.</Text>}
              {selected.status === 'In progress' && <Text style={styles.note}>Review the return date and coordinate the handover with the renter.</Text>}
              <Text style={styles.sectionTitle}>{selected.fulfillment === 'delivery' ? 'Delivery location' : 'Pickup location'}</Text>
              {selected.handoverCoordinate ? <BookingLocationCard
                key={`location-${selected.id}`}
                readOnly delivery={selected.fulfillment === 'delivery'}
                pickup={selected.handoverCoordinate} pickupLabel={selected.location}
                value={selected.handoverCoordinate} address={selected.location}
                expandedHeight={Math.max(260, sheetHeight - 235)}
              /> : <View style={styles.group}><Text style={styles.detailValue}>{selected.location}</Text><Text style={styles.note}>No saved map pin for this booking.</Text></View>}
            </ScrollView>
            {!!error && <Text accessibilityRole="alert" style={{ color: colors.error, paddingVertical: 12 }}>{error}</Text>}
            {confirmDecline ? <View style={styles.actionArea}><Text style={styles.confirmText}>Decline this booking request?</Text><View style={styles.actions}><Pressable accessibilityRole="button" style={styles.secondary} onPress={() => setConfirmDecline(false)}><Text style={styles.secondaryText}>Keep request</Text></Pressable><Pressable accessibilityRole="button" style={[styles.primary, styles.decline]} disabled={saving} onPress={() => void decide(selected.id, 'Declined')}><Text style={styles.primaryText}>Decline</Text></Pressable></View></View> : selected.status === 'Requested' ? <View style={styles.actionArea}><View style={styles.actions}><Pressable accessibilityRole="button" style={styles.secondary} onPress={() => setConfirmDecline(true)}><Text style={styles.secondaryText}>Decline</Text></Pressable><Pressable accessibilityRole="button" style={styles.primary} disabled={saving} onPress={() => void decide(selected.id, 'Confirmed')}><Text style={styles.primaryText}>{saving ? 'Saving…' : 'Accept request'}</Text></Pressable></View></View> : <View style={styles.actions}><Pressable accessibilityRole="button" style={styles.secondary} onPress={close}><Text style={styles.secondaryText}>Done</Text></Pressable></View>}
          </>}
        </View>
      </View>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  reference: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 19, color: colors.textSecondary, marginVertical: 3 },
  renterRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  renterIcon: { width: 44, height: 44, borderRadius: 16, backgroundColor: colors.surfaceGray, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.primaryDark, marginTop: 12, marginBottom: 12 },
  dateCards: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  dateCard: { flex: 1, padding: 14, borderRadius: 16, backgroundColor: colors.backgroundLight },
  dateValue: { fontFamily: fonts.semiBold, fontSize: 18, color: colors.orange },
  screen: { flex: 1, backgroundColor: colors.backgroundLight }, flex: { flex: 1 }, header: { paddingHorizontal: layout.screenGutter, paddingTop: 20, paddingBottom: 12 }, title: { fontFamily: fonts.bold, fontWeight: '700', fontSize: 28, color: colors.primaryDark }, subtitle: { fontSize: 15, lineHeight: 23, color: colors.textSecondary, marginTop: 7 },
  filters: { gap: 8, paddingHorizontal: layout.screenGutter, paddingVertical: 14 }, filter: { backgroundColor: colors.white, borderRadius: 24, paddingHorizontal: 15, paddingVertical: 12 }, activeFilter: { backgroundColor: colors.primaryBrandBlue }, filterText: { fontSize: 14, fontWeight: '500', color: colors.textSecondary }, white: { color: colors.white }, list: { paddingHorizontal: layout.screenGutter, paddingTop: 12 },
  card: { backgroundColor: colors.white, borderRadius: 22, padding: 16, marginBottom: 18, shadowColor: colors.primaryDark, shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.06, shadowRadius: 12, ...androidShadow(3) }, cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 }, carImage: { width: 88, height: 76 }, cardCopy: { flex: 1, gap: 5 }, carName: { fontFamily: fonts.semiBold, fontWeight: '600', fontSize: 16, lineHeight: 23, color: colors.primaryDark }, renter: { fontSize: 14, color: colors.primaryDark }, dates: { fontSize: 13, lineHeight: 20, color: colors.textSecondary }, cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginTop: 14 }, badge: { alignSelf: 'flex-start', fontSize: 11, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, overflow: 'hidden', ...statusText }, amount: { fontSize: 15, color: colors.primaryDark,  ...moneyText }, pressed: { opacity: 0.75 },
  empty: { alignItems: 'center', paddingHorizontal: 25, paddingVertical: 60 }, emptyIcon: { padding: 20, backgroundColor: '#EDF2FF', borderRadius: 28 }, emptyTitle: { fontSize: 19, fontWeight: '600', marginTop: 18, color: colors.primaryDark },
  modalRoot: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,23,42,0.4)' }, sheet: { backgroundColor: colors.white, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22 }, handleArea: { height: 30, alignItems: 'center', justifyContent: 'center' }, handle: { width: 40, height: 5, backgroundColor: colors.borderGray, borderRadius: 3 }, sheetHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }, sheetTitle: { fontFamily: fonts.bold, fontSize: 23, color: colors.primaryDark }, close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.backgroundLight, alignItems: 'center', justifyContent: 'center' }, sheetContent: { paddingTop: 10, paddingBottom: 24 }, bookingHero: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, borderRadius: 20, backgroundColor: colors.surfaceGray, marginBottom: 18 }, muted: { fontSize: 14, lineHeight: 21, color: colors.textSecondary }, statusPanel: { backgroundColor: colors.backgroundLight, borderRadius: 15, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }, group: { backgroundColor: colors.backgroundLight, borderRadius: 15, paddingHorizontal: 14, paddingVertical: 5, marginBottom: 12 }, detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 18, paddingVertical: 8 }, detailValue: { flex: 1, textAlign: 'right', color: colors.primaryDark, fontSize: 14, lineHeight: 21, fontWeight: '500' }, note: { fontSize: 13, lineHeight: 20, color: colors.textSecondary, marginBottom: 8 },
  actionArea: { paddingTop: 4 }, actions: { flexDirection: 'row', gap: 10, paddingTop: 8 }, primary: { flex: 1, minHeight: 50, borderRadius: 26, backgroundColor: colors.primaryBrandBlue, justifyContent: 'center', alignItems: 'center', padding: 12 }, secondary: { flex: 1, minHeight: 50, borderRadius: 26, backgroundColor: colors.surfaceGray, justifyContent: 'center', alignItems: 'center', padding: 12 }, primaryText: { color: colors.white, fontSize: 14, fontWeight: '600', textAlign: 'center' }, secondaryText: { color: colors.primaryDark, fontSize: 14, fontWeight: '600', textAlign: 'center' }, decline: { backgroundColor: colors.error }, confirmText: { fontSize: 15, fontWeight: '500', color: colors.primaryDark, marginVertical: 8 }, link: { color: colors.primaryBrandBlue, fontSize: 14, fontWeight: '600' },
});
