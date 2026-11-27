import { useRentals } from '../contexts/RentalContext';
import { CircleLoader } from '../components/CircleLoader';
import { RentalRefreshControl, RentalRefreshIndicator } from '../components/RentalRefreshControl';
import { CarCardImage } from '../components/CarCardImage';
import { RentalSyncStatus } from '../components/RentalSyncStatus';
import { MaintenanceDetailsSheet } from '../components/MaintenanceDetailsSheet';
import { type MaintenanceBooking } from '../components/MaintenanceFlowProvider';
import { useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, SectionList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeBottomNavigation } from '../components';
import { AppIcon } from '../components/AppIcon';
import { BookingRequestSheet } from '../components/BookingRequestSheet';
import { colors, fonts, layout } from '../theme';
import type { MainTab } from '../types/navigation';
import type { RentalRecord } from '../types/rental';
import type { BookingRequest } from '../types/booking';
import type { Vehicle } from '../types/map';
import { activityDateKey, parseActivityDate, formatActivityDate, formatActivityDateRange } from '../utils/activityDates';

type ActivityScreenProps = {
  initialRequestId?: string;
  requestFocusKey?: number;
  rentals?: RentalRecord[];
  requests?: BookingRequest[];
  onCancelRequest?: (id: string) => void;
  onMessageOwner?: (rentalId?: string) => void;
  onOpenRental?: (rental: RentalRecord) => void;
  onTabPress?: (tab: MainTab) => void;
  unreadMessagesCount?: number;
};
const serviceTabs = ['All', 'Rentals', 'Maintenance', 'Parts', 'Towing', 'Insurance'] as const;
const statusTabs = ['Ongoing', 'Upcoming', 'History'] as const;
const emptyImages = {
 All: require('../../assets/images/car (1).png'), Rentals: require('../../assets/images/car (1).png'),
 Maintenance: require('../../assets/images/service icons/repair.png'), Parts: require('../../assets/images/service icons/spare parts.png'),
 Towing: require('../../assets/images/service icons/tow truck.png'), Insurance: require('../../assets/images/service icons/insurance.png'),
};
function ActivityEmptyState({service,status,onExplore}: {service: typeof serviceTabs[number];status: StatusTab;onExplore:()=>void}) {
 const subject = {All:'activity',Rentals:'rentals',Maintenance:'maintenance bookings',Parts:'parts orders',Towing:'towing requests',Insurance:'insurance requests'}[service];
 const copy = status==='History' ? 'Your past bookings and requests will appear here.' : status==='Upcoming' ? 'Your scheduled bookings will appear here when confirmed.' : 'Your active bookings and requests will appear here.';
 return <View style={styles.empty}>
  <View style={styles.emptyOrbit}><View style={styles.emptyIcon}><Image source={emptyImages[service]} resizeMode="contain" style={{width:56,height:56,tintColor:colors.orange}} /></View><View style={styles.emptyBadge}><AppIcon name="bookings" size={18} color={colors.orange} /></View></View>
  <Text style={styles.emptyTitle}>No {status.toLowerCase()} {subject}</Text><Text style={styles.emptyCopy}>{copy}</Text>
  <Pressable accessibilityRole="button" onPress={onExplore} style={styles.emptyButton}><Text style={styles.emptyButtonText}>Explore services</Text><AppIcon name="arrowForward" size={18} color={colors.orange} /></Pressable>
 </View>;
}
const dateAccents = [colors.primaryBrandBlue, colors.orange, colors.primaryDark] as const;
type StatusTab = typeof statusTabs[number];
type ActivityItem = {
  id: string; date: string; vehicle: Vehicle; status: string; group: StatusTab;
  reference: string; maintenance?: MaintenanceBooking; rental?: RentalRecord; request?: BookingRequest;
};
function rentalItem(rental: RentalRecord): ActivityItem {
  return {
    id: rental.id, vehicle: rental.vehicle, reference: rental.bookingReference, rental,
    date: ['confirmed', 'awaiting_payment'].includes(rental.status) ? rental.startDate : rental.endDate,
    group: ['active','awaiting_payment'].includes(rental.status) ? 'Ongoing' : rental.status === 'confirmed' ? 'Upcoming' : 'History',
    status: { awaiting_payment: ({submitting:'Sending payment request',pending:'Awaiting payment approval',unknown:'Payment confirmation pending',review:'Payment confirmation pending',failed:'Payment unsuccessful'}[rental.paymentAttemptState ?? ''] ?? 'Payment required'), active: 'Rental in progress', confirmed: 'Confirmed', completed: 'Completed', canceled: 'Canceled' }[rental.status],
  };
}

export function ActivityScreen({ initialRequestId, requestFocusKey, rentals = [], requests = [], onCancelRequest, onMessageOwner, onOpenRental, onTabPress, unreadMessagesCount = 0 }: ActivityScreenProps) {
  const insets = useSafeAreaInsets();
  const { loading, error } = useRentals();
  // Local maintenance prototypes are not database activity.
  const maintenanceRequests: MaintenanceBooking[] = [];
  const [selectedMaintenanceId, setSelectedMaintenanceId] = useState<string>();
  const selectedMaintenance = maintenanceRequests.find(request => request.id === selectedMaintenanceId);
  const [service, setService] = useState<typeof serviceTabs[number]>('All');
  const [status, setStatus] = useState<StatusTab>('Ongoing');
  const [selectedRequestId, setSelectedRequestId] = useState<string>();
  useEffect(() => { if (initialRequestId) setSelectedRequestId(initialRequestId); }, [initialRequestId, requestFocusKey]);
  const selectedRequest = requests.find((request) => request.id === selectedRequestId);
  const items = useMemo<ActivityItem[]>(() => [
    ...requests.map((request): ActivityItem => ({
      id: request.id, vehicle: request.vehicle, reference: request.bookingReference, request,
      date: request.createdAt,
      group: request.status === 'pending' ? 'Ongoing' : 'History',
      status: { pending: 'Awaiting approval', canceled: 'Canceled', declined: 'Declined', expired: 'Expired' }[request.status],
    })),
    ...rentals.map(rentalItem),
  ], [requests, rentals]);
  const serviceItems = service === 'All' ? items : service === 'Rentals' ? items.filter(item => !item.maintenance) : service === 'Maintenance' ? items.filter(item => !!item.maintenance) : [];
  const visibleItems = serviceItems.filter((item) => item.group === status);
  const sections = useMemo(() => {
    const groups = new Map<string, ActivityItem[]>();
    for (const item of visibleItems) {
      const key = activityDateKey(item.date);
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return [...groups].sort(([first], [second]) => first === 'undated' ? 1 : second === 'undated' ? -1 : status === 'Upcoming' ? first.localeCompare(second) : second.localeCompare(first))
      .map(([key, data], index) => ({ key, data, date: parseActivityDate(key), accent: dateAccents[index % dateAccents.length] }));
  }, [visibleItems, status]);
  const openItem = (item: ActivityItem) => {
    if (item.maintenance) setSelectedMaintenanceId(item.maintenance.id);
    else if (item.request) setSelectedRequestId(item.request.id);
    else if (item.rental) onOpenRental?.(item.rental);
  };
  return <View style={styles.screen}>
    <StatusBar style="dark" />
    <SafeAreaView edges={['top']} style={styles.header}>
      <Text style={styles.title}>Activity</Text>
      <Text style={styles.subtitle}>Your bookings & services</Text>
    </SafeAreaView>
    <View style={styles.sheet}>
      <View style={styles.serviceTabs}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.serviceContent}>
        {serviceTabs.map((tab) => <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: service === tab }} onPress={() => setService(tab)} style={[styles.serviceChip, service === tab && styles.serviceSelected]}><Text style={[styles.serviceLabel, service === tab && styles.whiteText]}>{tab}</Text></Pressable>)}
      </ScrollView></View>
      <View style={styles.statusTabs}>{statusTabs.map((tab) => <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: status === tab }} onPress={() => setStatus(tab)} style={[styles.statusTab, status === tab && styles.statusSelected]}><Text style={[styles.statusLabel, status === tab && styles.statusSelectedLabel]}>{tab}</Text><Text style={[styles.count, status === tab && styles.statusSelectedLabel]}>{serviceItems.filter((item) => item.group === tab).length}</Text></Pressable>)}</View>
      <SectionList refreshControl={<RentalRefreshControl />} alwaysBounceVertical
        ListFooterComponent={<RentalSyncStatus />}
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, { paddingBottom: 120 + insets.bottom }]}
        ListHeaderComponent={<><RentalRefreshIndicator />
          {visibleItems.length > 0 && <View style={styles.listHeading}><Text style={styles.sectionTitle}>{status === 'History' ? 'Past activity' : status === 'Upcoming' ? 'Coming up' : 'In progress & requests'}</Text><Text style={styles.muted}>{visibleItems.length} {visibleItems.length === 1 ? 'activity' : 'activities'}</Text></View>}
        </>}
        ListEmptyComponent={loading ? <View style={styles.empty}><CircleLoader size={32} /><Text style={styles.emptyCopy}>Loading your activity…</Text></View> : error ? undefined : <ActivityEmptyState service={service} status={status} onExplore={() => onTabPress?.('discover')} />}
        renderSectionHeader={({ section }) => <View style={styles.dateHeader}>{section.date ? <><View style={[styles.dateBadge, { backgroundColor: colors.backgroundLight }]}><Text style={[styles.dateDay, { color: section.accent }]}>{section.date.getDate()}</Text><Text style={[styles.dateMonth, { color: section.accent }]}>{section.date.toLocaleDateString('en-GB', { month: 'short' })}</Text></View><View><Text style={styles.dateWeekday}>{section.date.toLocaleDateString('en-GB', { weekday: 'long' })}</Text><Text style={styles.dateYear}>{section.date.getFullYear()}</Text></View></> : <Text style={styles.dateWeekday}>Date to be confirmed</Text>}<View style={styles.dateLine} /></View>}
        renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`${item.vehicle.brand} ${item.vehicle.model}, ${item.status}. View details`} onPress={() => openItem(item)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
          <View style={styles.cardTop}><CarCardImage source={item.vehicle.image} style={{ width: 100, height: 84, marginVertical: 0 }} /><View style={styles.cardCopy}><Text style={styles.cardName}>{item.vehicle.brand} {item.vehicle.model}</Text><Text style={styles.reference}>{item.maintenance ? 'Maintenance' : 'Rental'} · {item.reference}</Text></View><View style={styles.chevron}><AppIcon name="chevronRight" color={colors.primaryBrandBlue} size={18} /></View></View>
          {item.maintenance && <Text style={styles.garageName}>{item.maintenance.garage.name}</Text>}
          <View style={styles.scheduleRow}>
            <View style={styles.calendarIcon}><AppIcon name="bookings" size={18} color={colors.orange} /></View>
            <View style={styles.scheduleCopy}>
              <Text style={styles.scheduleLabel}>{item.maintenance ? ((item.maintenance.status === 'confirmed' || item.maintenance.status === 'in_progress') && item.maintenance.quote ? 'Visit' : 'Preferred visit') : 'Rental dates'}</Text>
              <Text style={styles.scheduleDate}>{item.maintenance
                ? formatActivityDate((item.maintenance.status === 'confirmed' || item.maintenance.status === 'in_progress') && item.maintenance.quote ? item.maintenance.quote.visitAt : item.maintenance.preferredDate)
                : formatActivityDateRange((item.rental ?? item.request)!.startDate, (item.rental ?? item.request)!.endDate)}</Text>
            </View>
          </View>
          {item.rental?.status === 'awaiting_payment' && <Text style={styles.paymentNote}>{['unknown','review'].includes(item.rental.paymentAttemptState ?? '') ? 'Your payment status is being verified. Open this booking for the latest update.' : item.rental.paymentAttemptState === 'pending' ? 'Approve the payment on your phone. This booking will update when payment is confirmed.' : item.rental.paymentAttemptState === 'failed' ? 'The payment was not completed. Open the booking to review and retry.' : 'Open this booking to complete payment.'}</Text>}
          <View style={styles.cardBottom}><View style={[styles.badge, item.status === 'Canceled' && styles.canceledBadge]}><View style={[styles.statusDot, item.status === 'Canceled' && styles.canceledDot]} /><Text style={[styles.badgeText, item.maintenance && { fontFamily: fonts.regular }, item.status === 'Canceled' && styles.muted]}>{item.status}</Text></View><Text style={styles.cardAction}>{item.maintenance?.status === 'quoted' ? 'Review quote' : item.maintenance?.status === 'in_progress' ? 'Track service' : item.request?.status === 'pending' ? 'Follow request' : item.rental?.status === 'awaiting_payment' ? 'View payment' : 'View details'}</Text></View>
        </Pressable>}
      />
    </View>
    {selectedMaintenance && <MaintenanceDetailsSheet key={selectedMaintenance.id} request={selectedMaintenance} onClose={() => setSelectedMaintenanceId(undefined)} />}
    <HomeBottomNavigation activeTab="activity" onTabPress={onTabPress} unreadMessagesCount={unreadMessagesCount} />
    {selectedRequest?.status === 'pending' && <BookingRequestSheet existingRequest={selectedRequest} vehicle={selectedRequest.vehicle} visible onClose={() => setSelectedRequestId(undefined)} onRequestCanceled={(id) => { onCancelRequest?.(id); setSelectedRequestId(undefined); }} onMessageOwner={() => onMessageOwner?.(selectedRequest.id)} onOpenActivity={() => setSelectedRequestId(undefined)} />}
    <Modal transparent visible={!!selectedRequest && selectedRequest.status !== 'pending'} animationType="slide" onRequestClose={() => setSelectedRequestId(undefined)}><View style={styles.modalRoot}><Pressable accessibilityLabel="Close request details" accessibilityRole="button" onPress={() => setSelectedRequestId(undefined)} style={styles.backdrop} /><View style={[styles.requestSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}><Text style={styles.sectionTitle}>{selectedRequest?.status === 'declined' ? 'Request declined' : selectedRequest?.status === 'expired' ? 'Request expired' : 'Canceled request'}</Text><Text style={styles.cardName}>{selectedRequest?.vehicle.brand} {selectedRequest?.vehicle.model}</Text><Text style={styles.dates}>{selectedRequest?.startDate} – {selectedRequest?.endDate}</Text><Text style={styles.reference}>Reference: {selectedRequest?.bookingReference}</Text><Text style={styles.dates}>{selectedRequest?.handoverAddress}</Text><Pressable accessibilityRole="button" onPress={() => setSelectedRequestId(undefined)} style={styles.browseButton}><Text style={styles.browseText}>Close</Text></Pressable></View></View></Modal>
  </View>;
}
export const RentalsScreen = ActivityScreen;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { paddingHorizontal: layout.screenGutter, paddingTop: 10, paddingBottom: 18 },
  title: { fontFamily: fonts.bold, color: colors.textPrimary, fontSize: 25 },
  subtitle: { fontFamily: fonts.regular, color: colors.textSecondary, fontSize: 13, marginTop: 4 },
  sheet: { flex: 1, backgroundColor: colors.white },
  serviceTabs: { marginBottom: 16 },
  serviceContent: { paddingHorizontal: layout.screenGutter, gap: 8 },
  serviceChip: { backgroundColor: colors.backgroundLight, borderRadius: 22, paddingHorizontal: 16, minHeight: 42, justifyContent: 'center' },
  serviceSelected: { backgroundColor: colors.primaryBrandBlue },
  serviceLabel: { fontFamily: fonts.medium, color: colors.textSecondary, fontSize: 13 },
  whiteText: { color: colors.white },
  statusTabs: { flexDirection: 'row', backgroundColor: colors.backgroundLight, borderRadius: 16, padding: 4, marginHorizontal: layout.screenGutter, marginBottom: 8 },
  statusTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 42, borderRadius: 12 },
  statusSelected: { backgroundColor: colors.white },
  statusLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary },
  statusSelectedLabel: { color: colors.primaryBrandBlue },
  count: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.textSecondary },
  list: { paddingHorizontal: layout.screenGutter, paddingTop: 12 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.textPrimary },
  listHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 5 },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  dateHeader: { flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 17, marginBottom: 12 },
  dateBadge: { width: 45, height: 50, backgroundColor: colors.backgroundLight, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  dateDay: { fontFamily: fonts.bold, fontSize: 20, color: colors.primaryBrandBlue },
  dateMonth: { fontFamily: fonts.medium, fontSize: 12, color: colors.primaryBrandBlue },
  dateWeekday: { fontFamily: fonts.medium, fontSize: 13, color: colors.textPrimary },
  dateYear: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, marginTop: 4 },
  dateLine: { height: 1, backgroundColor: colors.borderGray, flex: 1, marginLeft: 6 },
  card: { backgroundColor: colors.backgroundLight, borderRadius: 19, padding: 15, marginBottom: 13 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  carImage: { width: 76, height: 56 },
  cardCopy: { flex: 1 },
  cardName: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.textPrimary },
  reference: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, marginTop: 6 },
  chevron: { width: 29, height: 29, borderRadius: 15, backgroundColor: colors.backgroundLight, justifyContent: 'center', alignItems: 'center' },
  dates: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.textSecondary, marginTop: 11 },
  garageName: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.textSecondary, marginTop: 12 },
  scheduleRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 12 },
  calendarIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.backgroundLight, alignItems: 'center', justifyContent: 'center' },
  scheduleCopy: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 2 },
  scheduleLabel: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 20, color: colors.textSecondary },
  scheduleDate: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.textPrimary },
  paymentNote: {fontFamily:fonts.regular,fontSize:12,lineHeight:19,color:colors.textSecondary,marginTop:12},
  cardBottom: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 16 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.backgroundLight, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 12 },
  statusDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primaryBrandBlue },
  badgeText: { fontFamily: fonts.regular, fontWeight: 'normal', color: colors.primaryBrandBlue, fontSize: 12 },
  canceledBadge: { backgroundColor: colors.surfaceGray },
  canceledDot: { backgroundColor: colors.textSecondary },
  cardAction: { fontFamily: fonts.medium, color: colors.primaryBrandBlue, fontSize: 12 },
  empty: { alignItems: 'center', paddingTop: 50, paddingBottom: 28, paddingHorizontal:12, gap: 16 },
  emptyIcon: { width: 98, height: 98, borderRadius: 49, backgroundColor: colors.backgroundLight, alignItems: 'center', justifyContent: 'center' },
  emptyOrbit: {width:122,height:122,borderRadius:61,borderWidth:1,borderStyle:'dashed',borderColor:colors.orange+'55',alignItems:'center',justifyContent:'center',marginBottom:8},
  emptyBadge: {position:'absolute',right:0,bottom:5,width:34,height:34,borderRadius:17,backgroundColor:colors.white,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:colors.orange+'25'},
  emptyButton: {minHeight:48,paddingHorizontal:22,borderRadius:24,backgroundColor:colors.orange+'14',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,marginTop:8},
  emptyButtonText: {fontFamily:fonts.medium,fontSize:14,color:colors.orange},
  emptyTitle: { fontFamily: fonts.semiBold, color: colors.textPrimary, fontSize: 17, textAlign: 'center' },
  emptyCopy: { fontFamily: fonts.regular, color: colors.textSecondary, fontSize: 13, lineHeight: 21, textAlign: 'center', maxWidth: 260 },
  browseButton: { minHeight: 44, borderRadius: 22, paddingHorizontal: 23, backgroundColor: colors.backgroundLight, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  browseText: { fontFamily: fonts.medium, color: colors.primaryBrandBlue, fontSize: 13 },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,23,42,0.4)' },
  requestSheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: colors.white, padding: 24, gap: 12 },
  pressed: { opacity: 0.75 },
});
