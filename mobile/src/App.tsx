import { useRentalConversations } from './hooks/useRentalConversations';
import type { DiscoverSearchState } from './screens/ExploreScreen';
import { RentalChatScreen } from './screens/RentalChatScreen';
import { submitOwnerVehicle, updateOwnerVehicle } from './services/ownerVehicles';
import { useNotifications } from './hooks/useNotifications';
import { getRental, saveListingEdits } from './services/rentals';
import { NotificationSheet } from './components/NotificationSheet';
import { RentalContext, useRentalData } from './contexts/RentalContext';
import { bookingView, rentalView, ownerBookingView } from './services/rentals';
import { Poppins_400Regular } from '@expo-google-fonts/poppins/400Regular';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { useFonts } from 'expo-font';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { AccountStatusScreen } from './screens/AccountStatusScreen';
import { acceptSession, authenticatedRequest, logout, request, restoreSession, setSessionExpiredHandler } from './services/auth';
import type { Authenticated, AuthUser, Challenge, Channel, PendingRegistration } from './services/auth';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MaintenanceFlowProvider } from './components/MaintenanceFlowProvider';
import { MOCK_ACTIVE_RENTAL } from './constants/mockRentals';

import { OwnerWorkspaceScreen } from './screens/OwnerWorkspaceScreen';
import { DriverWorkspaceScreen } from './screens/DriverWorkspaceScreen';
import type { FleetEdits } from './types/fleet';
import { MOCK_OWNER_BOOKINGS } from './constants/mockOwnerBookings';
import { initialOwnerProfile } from './types/ownerProfile';
import { ProfileProvider } from './contexts/ProfileContext';
import { MOCK_NOTIFICATIONS } from './constants/mockNotifications';
import { MOCK_USER_VEHICLES } from './constants/mockUserVehicles';
import { BONASSAMA_COORDINATE } from './constants/mockVehicles';
import {
  ActivityScreen,
  CarDetailScreen,
  DiscoverScreen,
  ForgotPasswordScreen,
  HomeScreen,
  LoginScreen,
  MessagesScreen,
  MyVehiclesScreen,
  OnboardingOneScreen,
  OnboardingThreeScreen,
  OnboardingTwoScreen,
  PasswordResetSuccessScreen,
  ProfileScreen,
  RentalDetailsScreen,
  ResetPasswordScreen,
  RoleSelectionScreen,
  SignUpScreen,
  SplashScreen,
  WelcomeScreen,
  VerifyCodeScreen,
} from './screens';
import type { BookingRequest } from './types/booking';
import type { VehicleReview } from './types/review';
import { MOCK_VEHICLE_REVIEWS } from './constants/mockReviews';
import type { Coordinate, Vehicle } from './types/map';
import type { MainTab } from './types/navigation';
import type { RentalRecord } from './types/rental';
import type { UserRole } from './types/user';
import type { UserVehicle } from './types/vehicle';

const SPLASH_DURATION_MS = 1800;

function workspaceRoles(user: AuthUser | null | undefined): UserRole[] {
  const roles = user?.roles
    .filter(membership => membership.status === 'active')
    .map(membership => membership.role) ?? [];
  // Development UI review only; this does not grant server-side roles.
  if (__DEV__ && user) {
    return Array.from(new Set<UserRole>([...roles, 'renter', 'owner']));
  }
  return roles;
}

type AuthScreen =
  | 'activity'
  | 'carDetail'
  | 'chat'
  | 'discover'
  | 'forgotPassword'
  | 'garage'
  | 'home'
  | 'login'
  | 'messages'
  | 'passwordResetSuccess'
  | 'profile'
  | 'rentalDetail'
  | 'resetPassword'
  | 'signUp'
  | 'verifyCode'
  | 'welcome';

export default function App() {
  const [generation, setGeneration] = useState(0);
  // Remount all workspace state after logout so accounts never share local drafts.
  return <Application key={generation} startAtWelcome={generation > 0} onSignedOut={() => setGeneration(value => value + 1)} />;
}

function Application({ onSignedOut, startAtWelcome }: { onSignedOut: () => void; startAtWelcome: boolean }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [restoreError, setRestoreError] = useState('');
  const [registration, setRegistration] = useState<PendingRegistration | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [verificationChannel, setVerificationChannel] = useState<Channel>('email');
  const [signupContacts, setSignupContacts] = useState({ email: '', phone: '' });
  const [resetChallengeId, setResetChallengeId] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  const [onboardingStep, setOnboardingStep] = useState<1 | 2 | 3>(1);
  const [isRoleSelectionVisible, setIsRoleSelectionVisible] = useState(false);
  const [authScreen, setAuthScreen] = useState<AuthScreen | null>(startAtWelcome ? 'welcome' : null);
  const [chatReturnScreen, setChatReturnScreen] =
    useState<'activity' | 'carDetail' | 'messages' | 'rentalDetail'>('messages');
  const rentalData = useRentalData(user);
  const inbox = useRentalConversations(user?.id, [...rentalData.requests,...rentalData.ownerRequests]);
  const conversations = inbox.conversations.filter(c=>c.workspace==='renter');
  const ownerConversations = inbox.conversations.filter(c=>c.workspace==='owner');
  const bookingRequests = rentalData.requests.filter(r => !['confirmed', 'awaiting_payment'].includes(r.status)).map(bookingView);
  const rentals = rentalData.requests.filter(r => ['confirmed', 'awaiting_payment'].includes(r.status)).map(rentalView);
  const [vehicleReviews, setVehicleReviews] = useState<VehicleReview[]>(MOCK_VEHICLE_REVIEWS);

  const [activeRole, setActiveRole] = useState<UserRole>('renter');
  const userRoles = workspaceRoles(user);
  useEffect(() => {
    const allowed = workspaceRoles(user);
    if (allowed.length) setActiveRole(current => allowed.includes(current) ? current : allowed[0]);
  }, [user]);
  const [ownerFleetEdits, setOwnerFleetEdits] = useState<Record<string, FleetEdits>>({});
  const ownerBookings = rentalData.ownerRequests.map(ownerBookingView);
  const [ownerProfile, setOwnerProfile] = useState(initialOwnerProfile);
  const [userVehicles, setUserVehicles] = useState<UserVehicle[]>([
    ...MOCK_USER_VEHICLES,
  ]);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [rentalChatId, setRentalChatId] = useState<string>();
  const [selectedConversationId, setSelectedConversationId] = useState<string>();
  const [selectedRentalSnapshot, setSelectedRental] = useState<RentalRecord>();
  const liveSelectedRental = rentalData.requests.find(r => r.id === selectedRentalSnapshot?.id);
  const selectedRental = liveSelectedRental ? rentalView(liveSelectedRental) : selectedRentalSnapshot;
  const [discoverSearchState,setDiscoverSearchState] = useState<DiscoverSearchState>();
  useEffect(() => { setDiscoverSearchState(undefined); }, [user?.id]);
  const [discoverCategory, setDiscoverCategory] = useState<import('./types/navigation').DiscoverCategory>('Cars');
  const [rentalDetailReturnScreen, setRentalDetailReturnScreen] = useState<'home' | 'activity'>('activity');
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle>();
  const [selectedVehicleOrigin, setSelectedVehicleOrigin] =
    useState<Coordinate>();
  const [vehicleDetailReturnScreen, setVehicleDetailReturnScreen] =
    useState<'activity' | 'chat' | 'discover' | 'home' | 'rentalDetail'>('home');
  const [ownerFocus, setOwnerFocus] = useState<{ id: string; nonce: number }>();
  const [activityFocus, setActivityFocus] = useState<{ id: string; nonce: number }>();
  const [showOwnerNotifications, setShowOwnerNotifications] = useState(false);
  const notificationData = useNotifications(user?.id, async target => {
    const record = await getRental(target.rentalId);
    rentalData.remember(record);
    if (target.workspace === 'owner' && record.ownerId === user?.id) {
      setActiveRole('owner'); setAuthScreen('home'); setOwnerFocus({ id: record.id, nonce: Date.now() });
    } else if (record.renterId === user?.id) {
      setActiveRole('renter');
      if (['confirmed','awaiting_payment'].includes(record.status)) {
        setSelectedRental(rentalView(record)); setRentalDetailReturnScreen('activity'); setAuthScreen('rentalDetail');
      } else { setActivityFocus({ id: record.id, nonce: Date.now() }); setAuthScreen('activity'); }
    }
    setShowOwnerNotifications(false);
  }, rentalData.refresh);
  const notifications = notificationData.view;


  const enterAccount = (profile: AuthUser) => {
    setUser(profile);
    const role = profile.roles.find(membership => membership.status === 'active')?.role;
    if (role) setActiveRole(role);
    setOwnerProfile({ ...initialOwnerProfile, name: profile.fullName, email: profile.email, phone: profile.phone });
    setRegistration(null); setChallenge(null); setResetCode('');
    setAuthScreen('home');
  };
  const restore = async () => {
    setRestoreError(''); setRestoring(true);
    try { const profile = await restoreSession(); if (profile) enterAccount(profile); }
    catch (error) { setRestoreError(error instanceof Error ? error.message : 'Unable to restore your session.'); }
    finally { setRestoring(false); }
  };
  useEffect(() => {
    setSessionExpiredHandler(onSignedOut);
    void restore();
    return () => setSessionExpiredHandler(() => {});
  }, []);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active' && user) {
        void authenticatedRequest<AuthUser>('me').then(profile => setUser(profile)).catch(() => {});
      }
    });
    return () => listener.remove();
  }, [user]);
  const finishAuthentication = async (result: Authenticated) => {
    await acceptSession(result); enterAccount(result.user);
  };
  const loggingOut = useRef(false);
  const handleLogout = async () => {
    if (loggingOut.current) return;
    loggingOut.current = true;
    try { await logout(); onSignedOut(); }
    catch (error) { Alert.alert('Unable to log out', error instanceof Error ? error.message : 'Please try again.'); }
    finally { loggingOut.current = false; }
  };

  const selectedConversation = conversations.find(
    ({ id }) => id === selectedConversationId,
  );
  const selectedVehicleBookingRequest = bookingRequests.find(
    (request) => request.vehicle.id === selectedVehicle?.id && request.status === 'pending',
  );
  const unreadMessagesCount = conversations.reduce(
    (total, conversation) => total + conversation.unreadCount,
    0,
  );

  const navigateToMainTab = (tab: MainTab) => {
    if (tab === 'discover') setDiscoverCategory('Cars');
    if (
      tab === 'home' ||
      tab === 'discover' ||
      tab === 'activity' ||
      tab === 'messages' ||
      tab === 'profile'
    ) {
      setAuthScreen(tab);
    }
  };

  const switchWorkspace = (role: UserRole) => {
    if (!userRoles.includes(role)) return;
    setActiveRole(role);
    setAuthScreen('home');
  };

  const openConversation = (
    conversationId: string,
    returnScreen: 'activity' | 'carDetail' | 'messages' | 'rentalDetail' = 'messages',
  ) => {
    setRentalChatId(undefined);
    setChatReturnScreen(returnScreen);
    setSelectedConversationId(conversationId);
    setAuthScreen('chat');
  };

  useEffect(() => {
    const splashTimer = setTimeout(() => {
      setIsSplashVisible(false);
    }, SPLASH_DURATION_MS);

    return () => clearTimeout(splashTimer);
  }, []);

  useEffect(
    () => () => {
    },
    [],
  );

  return (
    <SafeAreaProvider>
      <RentalContext.Provider value={rentalData}>
      <ProfileProvider user={user} onChange={profile => {
        setUser(current => current?.id === profile.id ? { ...current, fullName: profile.fullName } : current);
        setOwnerProfile(current => ({ ...current, name: profile.fullName, email: profile.email, phone: profile.phone, photoUri: profile.photoUrl ?? undefined, businessName: profile.owner.displayName, city: profile.owner.city, introduction: profile.owner.introduction, language: profile.language === 'fr' ? 'French' : 'English' }));
      }}>
      <MaintenanceFlowProvider rentals={[MOCK_ACTIVE_RENTAL]} onOpenActivity={() => setAuthScreen('activity')}>
      {isSplashVisible || restoring || (!fontsLoaded && !fontError) ? (
        <SplashScreen />
      ) : restoreError ? (
        <AccountStatusScreen title="Let’s reconnect" message={restoreError} actionLabel="Try again" onAction={restore} />
      ) : user && userRoles.length === 0 ? (
        <AccountStatusScreen title="Your account is verified" message="Your workspace is awaiting approval. You can check its status here and sign in again later."
          actionLabel="Check status" onAction={async () => enterAccount(await authenticatedRequest<AuthUser>('me'))} onLogout={handleLogout} />
      ) : activeRole === 'driver' && authScreen === 'home' ? (
        <DriverWorkspaceScreen accountName={user?.fullName} enabledRoles={userRoles} onRoleChange={switchWorkspace} onLogout={handleLogout} />
      ) : activeRole === 'owner' && authScreen === 'home' ? (
        <OwnerWorkspaceScreen key={user?.id} unreadNotificationCount={notifications.filter(n=>!n.read).length}
          initialBookingId={ownerFocus?.id}
          bookingFocusKey={ownerFocus?.nonce}
          onOpenNotifications={() => setShowOwnerNotifications(true)}
          bookings={ownerBookings}
          ownerProfile={ownerProfile} onOwnerProfileChange={setOwnerProfile}
          onBookingStatusChange={async (id, status) => { await rentalData.decide(id, status === 'Confirmed' ? 'accept' : 'decline'); }}
          fleetEdits={ownerFleetEdits} onEditVehicle={async (id, edits) => {
            const submission = rentalData.ownerVehicles.find(item => item.id === id);
            if (submission) {
              const accountId = user?.id;
              const saved = await updateOwnerVehicle(submission, edits);
              rentalData.rememberOwnerVehicle(saved, accountId);
              return;
            }
            const listing = rentalData.fleet.find(item => item.id === id);
            if (listing) { await saveListingEdits(listing, edits); await rentalData.refresh(); }
            setOwnerFleetEdits(current => ({ ...current, [id]: edits }));
          }} savedVehicles={userVehicles.filter(vehicle => vehicle.relationship === 'fleet' && vehicle.id.startsWith('owner-vehicle-'))} conversations={ownerConversations} onRefreshConversations={inbox.refresh} conversationsLoading={inbox.loading} conversationsError={inbox.error} enabledRoles={userRoles} onRoleChange={switchWorkspace} onLogout={handleLogout} onSaveVehicle={async (values, progress) => {
            if (!user) throw new Error('Sign in to submit a vehicle.');
            const accountId = user.id;
            try {
              const saved = await submitOwnerVehicle(accountId, values, progress);
              rentalData.rememberOwnerVehicle(saved, accountId);
            } finally { void rentalData.refresh(); }
          }} />
      ) : authScreen === 'carDetail' &&
        selectedVehicle &&
        selectedVehicleOrigin ? (
        <CarDetailScreen
          onOpenActivity={() => setAuthScreen('activity')}
          reviews={vehicleReviews.filter((review) => review.vehicleId === selectedVehicle.id)}
          onSaveReview={(input) => {
            const review: VehicleReview = {
              ...input,
              id: `${selectedVehicle.id}-your-review`,
              vehicleId: selectedVehicle.id,
              author: 'You',
              isOwn: true,
              createdAt: new Date().toISOString(),
            };
            setVehicleReviews((current) => [review, ...current.filter((item) => item.id !== review.id)]);
          }}
          bookingRequest={selectedVehicleBookingRequest}
          savedRental={rentalData.requests.find(r => r.listingId === selectedVehicle.id && r.lifecycle?.phase !== 'completed' && ['awaiting_payment','confirmed'].includes(r.status))}
          onOpenSavedRental={record => { setSelectedRental(rentalView(record)); setRentalDetailReturnScreen('activity'); setAuthScreen('rentalDetail'); }}
          onBack={() => setAuthScreen(vehicleDetailReturnScreen)}
          onMessageOwner={id => {
            const rentalId=id ?? rentalData.requests.find(r=>r.listingId===selectedVehicle.id)?.id;
            if(!rentalId) { Alert.alert('Message owner','Send a booking request to start a conversation about this car.'); return; }
            setRentalChatId(rentalId); setChatReturnScreen('carDetail'); setAuthScreen('chat');
          }}
          userLocation={selectedVehicleOrigin}
          vehicle={selectedVehicle}
        />
      ) : authScreen === 'chat' && rentalChatId ? (
        <RentalChatScreen key={`${user?.id}:${rentalChatId}`} rentalId={rentalChatId} role="renter" onBack={() => { setRentalChatId(undefined); void inbox.refresh(); setAuthScreen(chatReturnScreen); }} />
      ) : authScreen === 'chat' && selectedConversation ? (
        <RentalChatScreen key={`${user?.id}:${selectedConversation.id}`} rentalId={selectedConversation.id} role="renter" onBack={() => { void inbox.refresh(); setAuthScreen(chatReturnScreen); }} />
      ) : authScreen === 'discover' ? (
        <DiscoverScreen
          searchState={discoverSearchState}
          onSearchStateChange={setDiscoverSearchState}
          category={discoverCategory}
          onCategoryChange={setDiscoverCategory}
          onOpenVehicle={(vehicle, userLocation) => {
            setSelectedVehicle(vehicle);
            setSelectedVehicleOrigin(userLocation);
            setVehicleDetailReturnScreen('discover');
            setAuthScreen('carDetail');
          }}
          onTabPress={navigateToMainTab}
          unreadMessagesCount={unreadMessagesCount}
        />
      ) : authScreen === 'messages' ? (
        <MessagesScreen
          conversations={conversations}
          onRefresh={inbox.refresh} loading={inbox.loading} error={inbox.error}
          onOpenConversation={(conversationId) =>
            openConversation(conversationId, 'messages')
          }
          onTabPress={navigateToMainTab}
          unreadMessagesCount={unreadMessagesCount}
        />
      ) : authScreen === 'rentalDetail' && selectedRental ? (
        <RentalDetailsScreen
          onBack={() => setAuthScreen(rentalDetailReturnScreen)}
          onContactSupport={() => Alert.alert('Support','Support chat is not available yet.')}
          onFindCars={() => setAuthScreen('discover')}
          onManageRental={() => setAuthScreen('activity')}
          onMessageOwner={() =>
            (() => { setRentalChatId(selectedRental.id); setChatReturnScreen('rentalDetail'); setAuthScreen('chat'); })()
          }
          onViewCar={() => {
            setSelectedVehicle(selectedRental.vehicle);
            setSelectedVehicleOrigin(BONASSAMA_COORDINATE);
            setVehicleDetailReturnScreen('rentalDetail');
            setAuthScreen('carDetail');
          }}
          rental={selectedRental}
        />
      ) : authScreen === 'activity' ? (
        <ActivityScreen
          rentals={rentals}
          initialRequestId={activityFocus?.id}
          requestFocusKey={activityFocus?.nonce}
          requests={bookingRequests}
          onMessageOwner={id => { if(id) { setRentalChatId(id); setChatReturnScreen('activity'); setAuthScreen('chat'); } }}
          onOpenRental={(rental) => {
            setSelectedRental(rental);
            setRentalDetailReturnScreen('activity');
            setAuthScreen('rentalDetail');
          }}
          onTabPress={navigateToMainTab}
          unreadMessagesCount={unreadMessagesCount}
        />
      ) : authScreen === 'profile' ? (
        <ProfileScreen
          account={user ?? undefined}
          activeRole={activeRole}
          enabledRoles={userRoles}
          onLogout={handleLogout}
          onOpenGarage={() => setAuthScreen('garage')}
          onRoleChange={switchWorkspace}
          onTabPress={navigateToMainTab}
          unreadMessagesCount={unreadMessagesCount}
        />
      ) : authScreen === 'garage' ? (
        <MyVehiclesScreen
          activeRole={activeRole}
          onBack={() => setAuthScreen('profile')}
          onSaveVehicle={(vehicle) =>
            setUserVehicles((current) => [
              ...current.filter(
                (currentVehicle) => currentVehicle.id !== vehicle.id,
              ),
              vehicle,
            ])
          }
          vehicles={userVehicles}
        />
      ) : authScreen === 'home' ? (
        <HomeScreen
          rentals={rentals}
          onOpenService={(category) => {
            setDiscoverCategory(category);
            setAuthScreen('discover');
          }}
          onOpenRental={(rental) => {
            setSelectedRental(rental);
            setRentalDetailReturnScreen('home');
            setAuthScreen('rentalDetail');
          }}
          notifications={notifications}
          onMarkAllNotificationsRead={() => void notificationData.markAll()}
          onOpenNotification={notificationData.openNotice}
          notificationStatus={notificationData.error || notificationData.pushStatus}
          onOpenVehicle={(vehicle, userLocation) => {
            setSelectedVehicle(vehicle);
            setSelectedVehicleOrigin(userLocation);
            setVehicleDetailReturnScreen('home');
            setAuthScreen('carDetail');
          }}
          onTabPress={navigateToMainTab}
          unreadMessagesCount={unreadMessagesCount}
        />
      ) : authScreen === 'forgotPassword' ? (
        <ForgotPasswordScreen
          onBack={() => setAuthScreen('login')}
          onContinue={async (identifier) => {
            const result = await request<{ challengeId: string }>('forgot-password', { identifier });
            setRegistration(null); setResetCode(''); setResetChallengeId(result.challengeId);
            setResetIdentifier(identifier);
            setAuthScreen('verifyCode');
          }}
        />
      ) : authScreen === 'verifyCode' ? (
        <VerifyCodeScreen
          channel={registration ? verificationChannel : resetIdentifier.includes('@') ? 'email' : 'phone'}
          signup={!!registration}
          identifier={registration ? signupContacts[verificationChannel] || (verificationChannel === 'email' ? 'Your email address' : 'Your phone number') : resetIdentifier}
          challengeId={registration ? challenge?.challengeId : resetChallengeId}
          resendDelay={challenge?.resendAfterSeconds ?? 60}
          onBack={() => setAuthScreen(registration ? 'login' : 'forgotPassword')}
          onResend={async (channel = verificationChannel) => {
            if (registration) {
              const next = await request<Challenge>('resend-verification', { registrationToken: registration.registrationToken, channel });
              setChallenge(next); setVerificationChannel(channel);
            } else {
              const next = await request<{ challengeId: string }>('forgot-password', { identifier: resetIdentifier });
              setResetChallengeId(next.challengeId); setResetCode('');
            }
          }}
          onVerify={async code => {
            if (registration) {
              if (!challenge) throw new Error('Request a verification code before continuing.');
              await finishAuthentication(await request<Authenticated>('verify-signup', { registrationToken: registration.registrationToken, challengeId: challenge.challengeId, code }));
            } else {
              // Recovery codes are consumed atomically with the new password by the API.
              setResetCode(code); setAuthScreen('resetPassword');
            }
          }}
        />
      ) : authScreen === 'resetPassword' ? (
        <ResetPasswordScreen
          onBack={() => setAuthScreen('verifyCode')}
          onResetPassword={async newPassword => {
            await request('reset-password', { challengeId: resetChallengeId, code: resetCode, newPassword });
            setResetCode(''); setResetChallengeId(''); setAuthScreen('passwordResetSuccess');
          }}
        />
      ) : authScreen === 'passwordResetSuccess' ? (
        <PasswordResetSuccessScreen onLogin={() => setAuthScreen('login')} />
      ) : authScreen === 'login' ? (
        <LoginScreen
          onForgotPassword={() => setAuthScreen('forgotPassword')}
          onLogin={async (identifier, password) => {
            const result = await request<Authenticated | PendingRegistration>('login', { identifier, password });
            if (result.status === 'verification_required') {
              setRegistration(result); setChallenge(null);
              const channel = identifier.includes('@') ? 'email' : 'phone';
              setVerificationChannel(channel);
              setSignupContacts({ email: channel === 'email' ? identifier : '', phone: channel === 'phone' ? identifier : '' });
              setAuthScreen('verifyCode');
            } else await finishAuthentication(result);
          }}
          onSignUp={() => setAuthScreen('signUp')}
        />
      ) : authScreen === 'signUp' ? (
        <SignUpScreen
          role={activeRole}
          onChangeRole={() => { setIsRoleSelectionVisible(true); setAuthScreen(null); }}
          onLogin={() => setAuthScreen('login')}
          onSignUp={async input => {
            const result = await request<PendingRegistration & Challenge>('register', { ...input, role: activeRole });
            setRegistration(result); setChallenge(result); setVerificationChannel(input.channel);
            setSignupContacts({ email: input.email ?? '', phone: input.phone ?? '' });
            setAuthScreen('verifyCode');
          }}
        />
      ) : authScreen === 'welcome' ? (
        <WelcomeScreen
          onLogin={() => setAuthScreen('login')}
          onSignUp={() => setAuthScreen('signUp')}
        />
      ) : isRoleSelectionVisible ? (
        <RoleSelectionScreen
          onContinue={(roles) => {
            setActiveRole(roles.includes('renter') ? 'renter' : roles[0]);
            setAuthScreen('welcome');
          }}
        />
      ) : onboardingStep === 1 ? (
        <OnboardingOneScreen onNext={() => setOnboardingStep(2)} />
      ) : onboardingStep === 2 ? (
        <OnboardingTwoScreen
          onBack={() => setOnboardingStep(1)}
          onNext={() => setOnboardingStep(3)}
        />
      ) : (
        <OnboardingThreeScreen
          onBack={() => setOnboardingStep(2)}
          onFinish={() => setIsRoleSelectionVisible(true)}
        />
      )}
      <NotificationSheet visible={showOwnerNotifications} notifications={notifications}
        statusMessage={notificationData.error || notificationData.pushStatus}
        onClose={() => setShowOwnerNotifications(false)} onMarkAllRead={() => void notificationData.markAll()}
        onNotificationPress={notice => notificationData.openNotice(notice.id)} />
      </MaintenanceFlowProvider>
      </ProfileProvider>
    </RentalContext.Provider>
    </SafeAreaProvider>
  );
}
