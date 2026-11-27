import { NotificationButton } from '../components/NotificationButton';
import { OwnerPaymentsWallet } from '../components/OwnerPaymentsWallet';
import { useRentals } from '../contexts/RentalContext';
import { RentalRefreshControl, RentalRefreshIndicator } from '../components/RentalRefreshControl';
import { CarCardImage } from '../components/CarCardImage';
import { RentalSyncStatus } from '../components/RentalSyncStatus';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Alert, Image, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon, type AppIconName } from '../components/AppIcon';
import { colors, fonts, layout, shadows, moneyText, statusText } from '../theme';
import type { OwnerEarningsPeriod } from '../constants/mockOwnerEarnings';
import type { OwnerBooking } from '../constants/mockOwnerBookings';

type Props = { unreadNotificationCount?: number; onOpenNotifications: () => void; bookings: OwnerBooking[]; onOpenBooking: (id: string) => void; profileName?: string; profileImage?: ImageSourcePropType | null; period: OwnerEarningsPeriod; onPeriodChange: (period: OwnerEarningsPeriod) => void; navigation: ReactNode; onOpenEarnings: () => void; onOpenFleet: () => void; onOpenBookings: () => void; onAddVehicle: () => void; onOpenProfile: () => void };
const defaultProfileImage = require('../../assets/images/10075.jpeg');

export function OwnerDashboardScreen({ unreadNotificationCount = 0, onOpenNotifications, bookings, onOpenBooking, profileName = 'Munoh Nguchi', profileImage = defaultProfileImage, period, onPeriodChange, navigation, onOpenEarnings, onOpenFleet, onOpenBookings, onAddVehicle, onOpenProfile }: Props) {
  const [bookingFilter, setBookingFilter] = useState<'Requests' | 'Ongoing' | 'Upcoming'>('Requests');
  const filterStatus = { Requests: ['Requested'], Ongoing: ['In progress'], Upcoming: ['Confirmed', 'Awaiting payment'] };
  const activity = bookings.map(b => ({ id: b.id, icon: 'bookings' as const, title: b.status === 'Requested' ? 'New booking request' : b.status, detail: `${b.vehicle.brand} ${b.vehicle.model} · ${b.renter}`, time: '', status: b.payment }));
  const filteredBookings = bookings.filter(booking => filterStatus[bookingFilter].includes(booking.status));
  const [avatarFailed, setAvatarFailed] = useState(false);
  useEffect(() => setAvatarFailed(false), [profileImage]);
  const { ownerRequests } = useRentals();
  const collected = ownerRequests.filter(r => r.paymentState === 'paid').reduce((sum,r) => sum+r.pricing.rentalAmount+r.pricing.chauffeurAmount+r.pricing.deliveryAmount,0);
  const insets = useSafeAreaInsets();
  const [panel, setPanel] = useState<'notifications' | 'activity'>();
  const panelDrag = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 8 && gesture.dy > Math.abs(gesture.dx),
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dy > 60 || gesture.vy > 0.8) setPanel(undefined);
    },
  }), []);
  const actions: Array<{ title: string; subtitle: string; icon: AppIconName; onPress: () => void }> = [
    { title: 'Add vehicle', subtitle: 'Grow your fleet', icon: 'plus', onPress: onAddVehicle },
    { title: 'Bookings', subtitle: 'Review new requests', icon: 'bookings', onPress: onOpenBookings },
    { title: 'Fleet', subtitle: 'Manage your vehicles', icon: 'fleet', onPress: onOpenFleet },
    { title: 'Payments', subtitle: 'Paid bookings', icon: 'wallet', onPress: onOpenEarnings },
  ];
  const rows = activity.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => { setPanel(undefined); onOpenBooking(item.id); }} style={({ pressed }) => [styles.activityRow, pressed && styles.pressed]}>
    <View style={[styles.activityIcon, item.id === 'payment' && styles.successSoft, item.id === 'request' && accents.soft]}><AppIcon name={item.icon} color={item.id === 'payment' ? colors.success : item.id === 'request' ? accents.icon.color : colors.primaryBrandBlue} size={19} /></View>
    <View style={styles.activityCopy}>
      <Text style={styles.activityTitle}>{item.title}</Text>
      <Text style={styles.activityDetail}>{item.detail}</Text>
      <View style={polish.activityFooter}>
        <Text style={styles.activityTime}>{item.time}</Text>
        <Text style={[polish.status, item.id === 'request' && accents.requestStatus, item.id === 'payment' && [polish.payment, moneyText]]}>{item.status}</Text>
      </View>
    </View>
  </Pressable>);
  return <View style={styles.screen}>
    <StatusBar style="dark" />
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.fixedTop}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Open owner profile" onPress={onOpenProfile} style={styles.avatarContainer}>
            <AppIcon name="profile" size={28} color={colors.primaryBrandBlue} />
            {profileImage && !avatarFailed && <Image source={profileImage} resizeMode="cover" onError={() => setAvatarFailed(true)} style={styles.avatar} />}
          </Pressable>
          <View style={styles.headerCopy}><Text style={styles.greeting}>Welcome back,</Text><Text numberOfLines={1} style={styles.name}>{profileName}</Text></View>
          <NotificationButton onPress={onOpenNotifications} unreadCount={unreadNotificationCount} />
        </View>
      </View>
      <View style={styles.contentSheet}>
      <ScrollView refreshControl={<RentalRefreshControl />} alwaysBounceVertical style={styles.scrollArea} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: 120 + insets.bottom }]}>
<RentalRefreshIndicator />
        <OwnerPaymentsWallet amount={collected} onOpenPayments={onOpenEarnings} />
        <Text style={[styles.sectionTitle, { marginTop: 26 }]}>Quick actions</Text>
        <View style={styles.actions}>{actions.map(action => <Pressable key={action.title} accessibilityRole="button" onPress={action.onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <View style={[styles.actionIcon, action.title === 'Bookings' && accents.soft, action.title === 'Earnings' && accents.earningsSoft]}><AppIcon name={action.icon} color={action.title === 'Earnings' ? colors.success : action.title === 'Bookings' ? colors.orange : colors.primaryBrandBlue} size={26} strokeWidth={1.65} /></View><Text style={styles.actionTitle}>{action.title}</Text>
        </Pressable>)}</View>
        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Bookings</Text><Pressable accessibilityRole="button" onPress={onOpenBookings} style={styles.seeAll}><Text style={styles.link}>See all</Text></Pressable></View>
        <RentalSyncStatus />
        <View style={e.filters}>{(['Requests', 'Ongoing', 'Upcoming'] as const).map(filter => <Pressable key={filter} accessibilityRole="tab" accessibilityState={{ selected: filter === bookingFilter }} onPress={() => setBookingFilter(filter)} style={[e.filter, filter === bookingFilter && e.selectedFilter]}><Text style={[e.filterLabel, filter === bookingFilter && e.selectedLabel]}>{filter}</Text><Text style={accents.count}>{bookings.filter(booking => filterStatus[filter].includes(booking.status)).length}</Text></Pressable>)}</View>
        {filteredBookings.length ? filteredBookings.slice(0, 3).map(booking => <Pressable key={booking.id} accessibilityRole="button" accessibilityLabel={'View booking ' + booking.id} onPress={() => onOpenBooking(booking.id)} style={({pressed}) => [e.bookingCard, pressed && styles.pressed]}><View style={e.bookingTop}><CarCardImage source={booking.vehicle.image} style={{ width: 100, height: 84, marginVertical: 0 }} /><View style={e.bookingCopy}><Text style={e.carName}>{booking.vehicle.brand} {booking.vehicle.model}</Text><Text style={e.muted}>{booking.renter}</Text></View><AppIcon name="chevronRight" size={19} color={colors.primaryBrandBlue} /></View><View style={e.bookingBottom}><Text style={e.date}>{new Date(booking.pickup).toLocaleDateString('en-GB', {day:'numeric', month:'short'})} – {new Date(booking.returnAt).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'})}</Text><Text style={[e.status, booking.status === 'Requested' && accents.requestStatus]}>{booking.status === 'Requested' ? 'Needs review' : booking.status}</Text></View></Pressable>) : <View style={e.empty}><AppIcon name="bookings" color={colors.primaryBrandBlue} size={28} /><Text style={e.carName}>No {bookingFilter.toLowerCase()} bookings</Text><Text style={e.muted}>Your bookings will appear here.</Text></View>}
        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Recent activity</Text><Pressable accessibilityRole="button" onPress={() => setPanel('activity')} style={styles.seeAll}><Text style={styles.link}>See all</Text></Pressable></View>
        <View style={styles.activityList}>{rows.slice(0, 3)}</View>
      </ScrollView>
      </View>
    </SafeAreaView>
    {navigation}
    <Modal transparent visible={panel !== undefined} animationType="slide" onRequestClose={() => setPanel(undefined)}>
      <View style={styles.modalRoot}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close panel" style={styles.backdrop} onPress={() => setPanel(undefined)} />
        <View accessibilityViewIsModal style={[styles.panel, { paddingBottom: Math.max(insets.bottom, 24) }]}>
          <View style={styles.handleArea} {...panelDrag.panHandlers}><View style={styles.handle} /></View>
          <View style={styles.panelHeader}><Text style={styles.panelTitle}>{panel === 'activity' ? 'Recent activity' : 'Notifications'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close panel" onPress={() => setPanel(undefined)} style={styles.notification}><AppIcon name="close" size={22} /></Pressable></View>
          <ScrollView bounces={false} showsVerticalScrollIndicator={false}>{panel === 'activity' ? rows : <View style={styles.notificationEmpty}>
            <View style={styles.emptyBellHalo}><View style={styles.emptyBell}><AppIcon name="notification" color={colors.primaryBrandBlue} size={34} strokeWidth={1.6} /></View></View>
            <Text style={styles.emptyTitle}>You’re all caught up</Text>
            <Text style={styles.emptyDescription}>Booking requests, pickup reminders, and account updates will appear here.</Text>
          </View>}</ScrollView>
        </View>
      </View>
    </Modal>
  </View>;
}
const e = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 24, paddingHorizontal: 20, paddingVertical: 24, ...shadows.soft, shadowOpacity: 0.04, shadowRadius: 14, shadowOffset: { width: 0, height: 4 } },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  period: { flex: 1, minWidth: 0 }, visibility: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  totalLabel: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 }, muted: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.textSecondary }, link: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.primaryBrandBlue },
  amount: { fontFamily: fonts.bold, fontSize: 34, color: colors.primaryDark, marginTop: 8 }, currency: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary }, availableRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 2, alignItems: 'center', marginTop: 16 }, available: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.orange },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 28 }, button: { flex: 1, minHeight: 46, paddingHorizontal: 9, paddingVertical: 11, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }, primary: { backgroundColor: colors.primaryBrandBlue }, secondary: { backgroundColor: '#F5F7FA' }, whiteLabel: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.white },
  filters: { flexDirection: 'row', gap: 8, marginBottom: 18 }, filter: { flex: 1, flexDirection: 'row', gap: 5, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 23, backgroundColor: colors.backgroundLight, padding: 8 }, selectedFilter: { backgroundColor: colors.primaryBrandBlue }, filterLabel: { fontFamily: fonts.medium, fontSize: 12, color: colors.textSecondary }, selectedLabel: { color: colors.white },
  bookingCard: { backgroundColor: colors.backgroundLight, borderRadius: 23, padding: 16, marginBottom: 16 }, bookingTop: { flexDirection: 'row', alignItems: 'center', gap: 12 }, car: { width: 88, height: 70, backgroundColor: '#F6F8FC', borderRadius: 16 }, bookingCopy: { flex: 1, minWidth: 0 }, carName: { fontFamily: fonts.semiBold, fontSize: 14, lineHeight: 21, color: colors.textPrimary }, bookingBottom: { marginTop: 14, gap: 10 }, date: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.textSecondary }, status: { alignSelf: 'flex-start', fontSize: 12, color: colors.primaryBrandBlue, backgroundColor: '#EDF2FF', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, ...statusText }, empty: { alignItems: 'center', padding: 26, gap: 12 },
});
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white }, safeArea: { flex: 1 }, content: { paddingHorizontal: layout.screenGutter, paddingTop: 10 },
  fixedTop: { paddingHorizontal: layout.screenGutter, paddingTop: 10, paddingBottom: 16, backgroundColor: colors.white },
  contentSheet: { flex: 1, backgroundColor: colors.white },
  scrollArea: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 }, headerCopy: { flex: 1 },
  avatarContainer: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.surfaceGray, alignItems: 'center', justifyContent: 'center' },
  avatar: { ...StyleSheet.absoluteFill, width: 44, height: 44, borderRadius: 22 },
  greeting: { fontFamily: fonts.medium, fontWeight: '500', fontSize: 12, color: colors.textSecondary }, name: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.textPrimary, marginTop: 2 },
  notification: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  headerNotification: { backgroundColor: colors.white },
  earnings: { marginTop: 20, marginBottom: 26 },
  balanceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 20, marginTop: 4 },
  earnedColumn: { flex: 1.2 }, availableColumn: { flex: 1, alignItems: 'flex-end' },
  amount: { fontSize: 34, color: colors.earningsMint,  ...moneyText },
  availableAmount: { fontSize: 30, color: colors.white, textAlign: 'right',  ...moneyText },
  amountLabel: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5 },
  viewEarnings: { backgroundColor: colors.backgroundLight, borderRadius: 24, minHeight: 42, paddingHorizontal: 17, paddingVertical: 10, justifyContent: 'center', marginTop: 13 },
  viewEarningsText: { color: colors.primaryDark, fontFamily: fonts.semiBold, fontWeight: '600', fontSize: 13 },
  earningsHint: { fontFamily: fonts.medium, fontWeight: '500', fontSize: 13, lineHeight: 20, color: '#CBD5E1' }, sectionTitle: { fontFamily: fonts.bold, fontWeight: '700', fontSize: 17, color: colors.textPrimary },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14 }, action: { flexGrow: 1, flexBasis: '45%', minHeight: 80, flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14, borderRadius: 20, backgroundColor: colors.backgroundLight },
  actionIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#F0F4FC', alignItems: 'center', justifyContent: 'center', marginBottom: 0 }, actionTitle: { fontFamily: fonts.semiBold, fontWeight: '600', fontSize: 13, lineHeight: 19, flexShrink: 1, color: colors.textPrimary }, actionSubtitle: { fontFamily: fonts.medium, fontWeight: '500', fontSize: 13, lineHeight: 20, color: '#566174', marginTop: 6 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 8 }, seeAll: { minHeight: 44, justifyContent: 'center', paddingLeft: 16 }, link: { fontFamily: fonts.semiBold, fontWeight: '600', fontSize: 14, color: colors.primaryBrandBlue },
  activityList: { gap: 12 }, activityRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, marginBottom: 12, borderRadius: 20, backgroundColor: colors.backgroundLight },
  activityIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: '#EDF4FE', alignItems: 'center', justifyContent: 'center' }, activityCopy: { flex: 1, minWidth: 0 }, activityTitle: { fontFamily: fonts.semiBold, fontWeight: '600', fontSize: 13, lineHeight: 20, color: colors.textPrimary },
  activityDetail: { fontFamily: fonts.medium, fontWeight: '500', fontSize: 12, lineHeight: 18, color: '#566174', marginTop: 5 }, activityTime: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: '#566174', marginTop: 4 },
  activityStatus: { maxWidth: '28%', fontSize: 12, lineHeight: 18, textAlign: 'right', color: colors.primaryBrandBlue, ...statusText }, successSoft: { backgroundColor: '#EAF7EF' }, successText: { color: colors.success }, pressed: { opacity: 0.7 },
  modalRoot: { flex: 1, justifyContent: 'flex-end' }, backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,23,42,0.45)' }, panel: { maxHeight: '80%', backgroundColor: colors.backgroundLight, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24 },
  panelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }, panelTitle: { fontFamily: fonts.bold, fontWeight: '700', fontSize: 22, color: colors.textPrimary },
  handleArea: { alignItems: 'center', justifyContent: 'center', height: 28, marginTop: -14, marginBottom: 8 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderGray },
  notificationEmpty: { alignItems: 'center', paddingTop: 14, paddingBottom: 36, paddingHorizontal: 12 },
  emptyBellHalo: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F0F4FC', marginBottom: 24 },
  emptyBell: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5EDFC' },
  emptyTitle: { fontFamily: fonts.semiBold, fontWeight: '600', fontSize: 19, color: colors.textPrimary, textAlign: 'center' },
  emptyDescription: { maxWidth: 290, fontFamily: fonts.regular, fontSize: 14, lineHeight: 22, color: '#566174', textAlign: 'center', marginTop: 10 },
});

const polish = StyleSheet.create({
  activityFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 12 },
  status: { alignSelf: 'flex-start', fontSize: 11, lineHeight: 17, color: colors.primaryBrandBlue, backgroundColor: '#EDF2FF', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 12, ...statusText },
  payment: { color: colors.success, backgroundColor: '#EAF7EF', fontSize: 13 },
});

const accents = StyleSheet.create({
  earningsSoft: { backgroundColor: colors.success + '14' },
  soft: { backgroundColor: colors.orange + '14' },
  icon: { color: colors.orange },
  requestStatus: { backgroundColor: colors.orange + '14', color: colors.orange },
  count: { minWidth: 20, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 10, backgroundColor: colors.orange + '14', color: colors.orange, textAlign: 'center', fontFamily: fonts.semiBold, fontSize: 11 },
});
