import { Alert } from 'react-native';
import { OwnerBookingPaymentsScreen } from './OwnerBookingPaymentsScreen';
import { RentalChatScreen } from './RentalChatScreen';
import { useEffect, useState } from 'react';
import { useRentals } from '../contexts/RentalContext';
import { ownerVehicleFleetItem } from '../services/ownerVehicles';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, type AppIconName } from '../components/AppIcon';
import { WorkspaceBottomNavigation } from '../components/HomeBottomNavigation';
import { colors, fonts, layout } from '../theme';
import type { OwnerTab } from '../types/navigation';
import type { UserRole } from '../types/user';
import { OwnerProfileScreen } from './OwnerProfileScreen';
import type { OwnerProfile } from '../types/ownerProfile';
import { OwnerDashboardScreen } from './OwnerDashboardScreen';
import { OwnerFleetScreen } from './OwnerFleetScreen';
import { OwnerBookingsScreen } from './OwnerBookingsScreen';
import type { OwnerBooking } from '../constants/mockOwnerBookings';
import { OwnerVehicleDetailsScreen } from './OwnerVehicleDetailsScreen';
import type { FleetEdits, FleetItem } from '../types/fleet';
import type { UserVehicle } from '../types/vehicle';
import type { OwnerEarningsPeriod } from '../constants/mockOwnerEarnings';
import { MessagesScreen } from './MessagesScreen';
import type { ChatConversation } from '../types/chat';
import { VehicleFormSheet, type VehicleFormValues } from '../components/VehicleFormSheet';

const tabs: Array<{ key: OwnerTab; label: string; icon: AppIconName }> = [
  { key: 'dashboard', label: 'Dashboard', icon: 'activity' },
  { key: 'fleet', label: 'Fleet', icon: 'fleet' },
  { key: 'bookings', label: 'Bookings', icon: 'bookings' },
  { key: 'messages', label: 'Messages', icon: 'messages' },
  { key: 'profile', label: 'Profile', icon: 'profile' },
];

const descriptions: Record<Exclude<OwnerTab, 'profile'>, string> = {
  dashboard: 'Your rental business at a glance.',
  fleet: 'Your vehicles, availability and daily rates.',
  bookings: 'Your requests, pickups and returns.',
  messages: 'Conversations with renters and drivers.',
};

// Navigation foundation only; owner data and operational screens follow next.
export function OwnerWorkspaceScreen({ unreadNotificationCount, initialBookingId, bookingFocusKey, onOpenNotifications, enabledRoles, onRoleChange, onLogout, onSaveVehicle, conversations, onRefreshConversations, conversationsLoading, conversationsError, savedVehicles, fleetEdits, onEditVehicle, bookings, onBookingStatusChange, ownerProfile, onOwnerProfileChange }: {
  unreadNotificationCount?: number;
  initialBookingId?: string;
  bookingFocusKey?: number;
  onOpenNotifications: () => void;
  ownerProfile: OwnerProfile;
  onOwnerProfileChange: (profile: OwnerProfile) => void;
  bookings: OwnerBooking[];
  onBookingStatusChange: (id: string, status: 'Confirmed' | 'Declined') => Promise<void>;
  fleetEdits: Record<string, FleetEdits>;
  onEditVehicle: (id: string, edits: FleetEdits) => Promise<void>;
  savedVehicles: UserVehicle[];
  conversations: ChatConversation[];
  onRefreshConversations: () => Promise<void>;
  conversationsLoading: boolean;
  conversationsError: string;
  enabledRoles: UserRole[];
  onRoleChange: (role: UserRole) => void;
  onLogout: () => void;
  onSaveVehicle: (values: VehicleFormValues, onProgress?: (message: string) => void) => Promise<void>;
}) {
  const [tab, setTab] = useState<OwnerTab>('dashboard');
  const { ownerVehicles } = useRentals();
  const [showEarnings, setShowEarnings] = useState(false);
  const [dashboardBookingId, setDashboardBookingId] = useState<string>();
  useEffect(() => { if (initialBookingId) { setDashboardBookingId(initialBookingId); setTab('bookings'); setSelectedVehicle(undefined); setConversationId(undefined); setShowEarnings(false); } }, [initialBookingId, bookingFocusKey]);
  const [earningsPeriod, setEarningsPeriod] = useState<OwnerEarningsPeriod>('month');
  const [showVehicleForm, setShowVehicleForm] = useState(false);
  const [rentalChatId, setRentalChatId] = useState<string>();
  const [conversationId, setConversationId] = useState<string>();
  const [selectedVehicle, setSelectedVehicle] = useState<FleetItem>();
  const selectedConversation = conversations.find(item => item.id === conversationId);
  const unreadMessagesCount = conversations.reduce((total, item) => total + item.unreadCount, 0);
  const navigation = <WorkspaceBottomNavigation activeTab={tab} onTabPress={next => { setDashboardBookingId(undefined); setTab(next); }} tabs={tabs} unreadMessagesCount={unreadMessagesCount} />;
  if (rentalChatId) return <RentalChatScreen key={rentalChatId} rentalId={rentalChatId} role="owner" onBack={() => { setDashboardBookingId(rentalChatId); setRentalChatId(undefined); void onRefreshConversations(); }} />;
  if (selectedConversation) return <RentalChatScreen key={selectedConversation.id} rentalId={selectedConversation.id} role="owner" onBack={() => { setConversationId(undefined); void onRefreshConversations(); }} />;
  if (tab === 'bookings') return <OwnerBookingsScreen initialBookingId={dashboardBookingId} navigation={navigation} bookings={bookings} onStatusChange={onBookingStatusChange} onMessage={setRentalChatId} />;
  if (tab === 'messages') return <MessagesScreen subtitle="Your rental conversations" loading={conversationsLoading} error={conversationsError} onRefresh={onRefreshConversations} conversations={conversations} unreadMessagesCount={unreadMessagesCount} bottomNavigation={navigation} onOpenConversation={id => { setConversationId(id); }} />;
  if (showEarnings) return <OwnerBookingPaymentsScreen onBack={() => setShowEarnings(false)} onOpenBooking={id => { setShowEarnings(false); setDashboardBookingId(id); setTab('bookings'); }} />;
  if (selectedVehicle) {
    const submission = ownerVehicles.find(vehicle => vehicle.id === selectedVehicle.id);
    const car = submission ? ownerVehicleFleetItem(submission) : { ...selectedVehicle, ...fleetEdits[selectedVehicle.id] };
    return <OwnerVehicleDetailsScreen key={car.id} car={car} onBack={() => setSelectedVehicle(undefined)} onSave={edits => onEditVehicle(car.id, edits)} />;
  }
  if (tab === 'fleet') return <>
    <OwnerFleetScreen savedVehicles={savedVehicles} edits={fleetEdits} onOpenVehicle={setSelectedVehicle} navigation={navigation} onAddVehicle={() => setShowVehicleForm(true)} />
    <VehicleFormSheet activeRole="owner" visible={showVehicleForm} onClose={() => setShowVehicleForm(false)} onSave={async (values, progress) => { await onSaveVehicle(values, progress); setShowVehicleForm(false); }} />
  </>;
  if (tab === 'dashboard') return <>
    <OwnerDashboardScreen unreadNotificationCount={unreadNotificationCount} onOpenNotifications={onOpenNotifications} bookings={bookings} onOpenBooking={id => { setDashboardBookingId(id); setTab('bookings'); }} profileName={ownerProfile.name} profileImage={ownerProfile.photoUri ? { uri: ownerProfile.photoUri } : null} period={earningsPeriod} onPeriodChange={setEarningsPeriod} navigation={navigation} onOpenEarnings={() => setShowEarnings(true)} onOpenFleet={() => setTab('fleet')} onOpenBookings={() => { setDashboardBookingId(undefined); setTab('bookings'); }} onOpenProfile={() => setTab('profile')} onAddVehicle={() => setShowVehicleForm(true)} />
    <VehicleFormSheet activeRole="owner" visible={showVehicleForm} onClose={() => setShowVehicleForm(false)} onSave={async (values, progress) => { await onSaveVehicle(values, progress); setShowVehicleForm(false); setTab('fleet'); }} />
  </>;
  if (tab === 'profile') {
    return <OwnerProfileScreen profile={ownerProfile} onChange={onOwnerProfileChange} enabledRoles={enabledRoles} onRoleChange={onRoleChange} onLogout={onLogout} navigation={navigation} onSupport={() => Alert.alert('Support', 'Support chat is not available yet.')} />;
  }
  const selected = tabs.find(item => item.key === tab)!;
  return <View style={styles.screen}>
    <StatusBar style="light" />
    <SafeAreaView edges={['top']} style={styles.header}>
      <Text style={styles.eyebrow}>CAR OWNER</Text>
      <Text style={styles.title}>{selected.label}</Text>
      <Text style={styles.subtitle}>{descriptions[tab]}</Text>
    </SafeAreaView>
    <View style={styles.sheet}>
      <View style={styles.icon}><AppIcon name={selected.icon} color={colors.primaryBrandBlue} size={30} /></View>
      <Text style={styles.emptyTitle}>{selected.label} coming soon</Text>
      <Text style={styles.emptyCopy}>Your car owner workspace is ready. This section will be available soon.</Text>
    </View>
    {navigation}
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.primaryDark },
  header: { paddingHorizontal: layout.screenGutter, paddingTop: 24, paddingBottom: 28 },
  eyebrow: { color: '#A9BCD6', fontFamily: fonts.medium, fontSize: 12, letterSpacing: 1.4 },
  title: { color: colors.white, fontFamily: fonts.bold, fontSize: 30, marginTop: 10 },
  subtitle: { color: '#CBD5E1', fontFamily: fonts.regular, fontSize: 14, marginTop: 7 },
  sheet: { flex: 1, backgroundColor: colors.backgroundLight, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 28, paddingBottom: 130, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 68, height: 68, borderRadius: 24, backgroundColor: '#EDF4FE', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: colors.textPrimary, fontFamily: fonts.semiBold, fontSize: 18, marginTop: 20 },
  emptyCopy: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: 14, lineHeight: 22, textAlign: 'center', marginTop: 10 },
});
