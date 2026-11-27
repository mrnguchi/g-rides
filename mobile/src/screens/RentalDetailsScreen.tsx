import type { ScrollViewInstance } from 'react-native';
import { BookingProfilePhoto } from '../components/BookingProfilePhoto';
import { androidShadow } from '../theme/androidShadow';
import { RentalHandoverCard } from '../components/RentalHandoverCard';
import { useRentalPayment } from '../hooks/useRentalPayment';
import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { CarCardImage } from '../components/CarCardImage';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  BackButton,
  PaymentMethodSheet,
} from '../components';
import { BookingLocationCard } from '../components/BookingLocationCard';
import { useScreenBackNavigation } from '../hooks/useScreenBackNavigation';
import { colors, fonts, layout, moneyText } from '../theme';
import type { RentalRecord, RentalStatus } from '../types/rental';

type RentalDetailsScreenProps = {
  onBack?: () => void;
  onContactSupport?: () => void;
  onFindCars?: () => void;
  onManageRental?: () => void;
  onMessageOwner?: () => void;
  onViewCar?: () => void;
  rental: RentalRecord;
};

type StatusPresentation = {
  actionLabel: string;
  background: string;
  color: string;
  description: string;
  icon: ImageSourcePropType;
  label: string;
  title: string;
};

const carIcon = require('../../assets/images/car (1).png');
const canceledIcon = require('../../assets/images/forbidden.png');
const completedIcon = require('../../assets/images/check-mark.png');
const deliveryIcon = require('../../assets/images/fast-delivery.png');
const driverIcon = require('../../assets/images/driver.png');
const durationIcon = require('../../assets/images/time-left.png');
const logoBlue = require('../../assets/images/logo-blue.png');
const walletIcon = require('../../assets/images/wallet.png');

const statusPresentation: Record<RentalStatus, StatusPresentation> = {
  confirmed: { actionLabel: 'View Activity', background: '#EAF7EF', color: colors.success, description: 'Payment received. Your car is reserved.', icon: completedIcon, label: 'Confirmed', title: 'Booking confirmed' },
  active: {
    actionLabel: 'Manage rental',
    background: '#EAF7EF',
    color: colors.success,
    description:
      'Your rental has started. Confirm the return when you hand the car back to the owner.',
    icon: durationIcon,
    label: 'Active',
    title: 'Rental in progress',
  },
  canceled: {
    actionLabel: 'Find a car',
    background: '#FDECEC',
    color: colors.error,
    description:
      'This booking was canceled. Review the cancellation and refund information below.',
    icon: canceledIcon,
    label: 'Canceled',
    title: 'Booking canceled',
  },
  completed: {
    actionLabel: 'Rate rental',
    background: '#EDF4FE',
    color: colors.primaryBrandBlue,
    description:
      'This rental has been completed successfully. Your receipt and final payment summary are available below.',
    icon: completedIcon,
    label: 'Completed',
    title: 'Rental completed',
  },
  awaiting_payment: {
    actionLabel: 'Pay now',
    background: '#EDF4FE',
    color: colors.primaryBrandBlue,
    description:
      'The car owner accepted your request. Complete payment to secure the vehicle and receive pickup instructions.',
    icon: completedIcon,
    label: 'Awaiting payment',
    title: 'Your request was accepted',
  },
};

type DetailCellProps = {
  helper?: string;
  icon: ImageSourcePropType;
  label: string;
  value: string;
};

function DetailCell({ helper, icon, label, value }: DetailCellProps) {
  return (
    <View style={styles.detailCell}>
      <View style={styles.detailIconContainer}>
        <Image resizeMode="contain" source={icon} style={styles.detailIcon} />
      </View>
      <View style={styles.detailCellCopy}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>
          {value}
        </Text>
        {helper && <Text style={styles.detailHelper}>{helper}</Text>}
      </View>
    </View>
  );
}

type PaymentRowProps = {
  emphasized?: boolean;
  label: string;
  value: string;
  valueColor?: string;
};

function PaymentRow({
  emphasized = false,
  label,
  value,
  valueColor,
}: PaymentRowProps) {
  return (
    <View style={[styles.paymentRow, emphasized && styles.totalPaymentRow]}>
      <Text style={[styles.paymentLabel, emphasized && styles.totalPaymentLabel]}>
        {label}
      </Text>
      <Text
        style={[
          styles.paymentValue,
          emphasized && styles.totalPaymentValue,
          !value.includes('XAF') && { fontFamily: fonts.medium },
          valueColor ? { color: valueColor } : undefined,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function formatMoney(amount: number) {
  return `${amount.toLocaleString('en-US')} XAF`;
}

export function RentalDetailsScreen({
  onBack,
  onContactSupport,
  onFindCars,
  onManageRental,
  onMessageOwner,
  onViewCar,
  rental,
}: RentalDetailsScreenProps) {
  const [notice, setNotice] = useState<string>();
  const [isPaymentSheetVisible, setIsPaymentSheetVisible] = useState(false);

  const scroll = useRef<ScrollViewInstance>(null);
  const [handoverY, setHandoverY] = useState(0);
  const payment = useRentalPayment(rental.paymentId, isPaymentSheetVisible);
  const presentation = statusPresentation[rental.status];
  const nextStep = rental.status === 'active'
    ? {
        title: 'Return details',
        description: `Return by ${rental.endDate}, ${rental.endTime}.`,
      }
    : rental.status === 'awaiting_payment'
      ? {
          title: 'Prepare for pickup',
          description: 'Review the payment summary and complete payment before collecting your car.',
        }
      : undefined;
  const amountDue = rental.amountDueXaf ?? rental.totalPaidXaf + rental.depositXaf;

  const paymentRows = useMemo(() => {
    if (rental.pricing) return [
      { label: 'Rental amount', value: formatMoney(rental.pricing.rentalAmount) },
      ...(rental.pricing.chauffeurAmount ? [{ label: 'Driver', value: formatMoney(rental.pricing.chauffeurAmount) }] : []),
      ...(rental.pricing.deliveryAmount ? [{ label: 'Delivery', value: formatMoney(rental.pricing.deliveryAmount) }] : []),
      { label: 'Security deposit', value: formatMoney(rental.pricing.deposit) },
      { label: rental.status === 'confirmed' ? 'Total paid' : 'Amount due', value: formatMoney(rental.status === 'confirmed' ? rental.totalPaidXaf : rental.status === 'canceled' ? 0 : amountDue), emphasized: true },
    ];
    if (rental.status === 'awaiting_payment') {
      return [
        { label: 'Rental amount', value: formatMoney(rental.totalPaidXaf) },
        { label: 'Security deposit', value: formatMoney(rental.depositXaf) },
        { label: 'Payment status', value: 'Payment required' },
        { label: 'Amount due', value: formatMoney(amountDue), emphasized: true },
      ];
    }

    if (rental.status === 'completed') {
      return [
        { label: 'Rental total', value: formatMoney(rental.totalPaidXaf) },
        { label: 'Security deposit', value: formatMoney(rental.depositXaf) },
        { label: 'Deposit outcome', value: rental.depositXaf > 0 ? 'Refund not confirmed' : 'No deposit' },
        { label: 'Payment status', value: 'Paid in full', emphasized: true },
      ];
    }

    if (rental.status === 'canceled') {
      return [
        { label: 'Amount charged', value: formatMoney(rental.totalPaidXaf) },
        { label: 'Security deposit', value: formatMoney(rental.depositXaf) },
        { label: 'Refund status', value: 'No payment collected' },
        { label: 'Balance due', value: '0 XAF', emphasized: true },
      ];
    }

    return [
      { label: 'Total paid', value: formatMoney(rental.totalPaidXaf) },
      { label: 'Security deposit', value: formatMoney(rental.depositXaf) },
      { label: 'Deposit status', value: rental.depositXaf > 0 ? 'Refund not confirmed' : 'No deposit' },
      { label: 'Payment status', value: 'Paid in full', emphasized: true },
    ];
  }, [amountDue, rental.depositXaf, rental.status, rental.totalPaidXaf, rental.pricing]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(undefined), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const handleBack = () => {
    if (isPaymentSheetVisible) {
      setIsPaymentSheetVisible(false);
      return;
    }

    onBack?.();
  };
  const backGestureHandlers = useScreenBackNavigation(handleBack);

  const completePaymentMethodSelection = payment.pay;

  const handlePrimaryAction = () => {
    if (rental.status === 'awaiting_payment') {
      setIsPaymentSheetVisible(true);
      return;
    }
    if (rental.status === 'completed') {
      scroll.current?.scrollTo({ y: handoverY, animated: true });
      return;
    }
    if (rental.status === 'canceled') {
      onFindCars?.();
      return;
    }
    scroll.current?.scrollTo({ y: handoverY, animated: true });
  };

  return (
    <View style={styles.screen} {...backGestureHandlers}>
      <StatusBar style="dark" />

      <SafeAreaView edges={['top']} style={styles.headerSafeArea}>
        <View style={styles.header}>
          <BackButton accessibilityLabel="Back to rentals" onPress={handleBack} />
          <Text style={styles.headerTitle}>Rental details</Text>
          <View style={styles.headerSpacer} />
        </View>
      </SafeAreaView>

      <ScrollView ref={scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.detailsSheet}>
          <View style={styles.bookingHero}>
          <CarCardImage source={rental.vehicle.image} style={styles.carImage} />
          <View style={styles.vehicleCopy}>
            <View style={styles.identityRow}>
              <Text numberOfLines={2} style={styles.vehicleName}>{rental.vehicle.brand} {rental.vehicle.model}</Text>

            </View>
            <Text style={styles.reference}>Booking #{rental.bookingReference}</Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: presentation.background },
              ]}
            >
              <Text style={[styles.statusText, { color: presentation.color }]}>
                {presentation.label}
              </Text>
            </View>
          </View>
          </View>

        <View style={styles.ownerCard}>
          <BookingProfilePhoto uri={rental.ownerPhotoUrl} name={rental.ownerName ?? 'Car owner'} />
          <View style={styles.ownerCopy}>
            <Text style={styles.reference}>Car owner</Text>
            <Text style={styles.ownerName}>{rental.ownerName ?? 'Car owner'}</Text>

          </View>
          <Pressable
            accessibilityLabel="Message car owner"
            accessibilityRole="button"
            onPress={onMessageOwner}
            style={({ pressed }) => [styles.ownerAction, pressed && styles.pressed]}
          >
            <Ionicons
              color={colors.primaryBrandBlue}
              name="chatbubble-ellipses-outline"
              size={20}
            />
          </Pressable>
          <Pressable
            accessibilityLabel="Call car owner"
            accessibilityRole="button"
            onPress={() => setNotice('Preparing a call to the car owner.')}
            style={({ pressed }) => [styles.ownerAction, pressed && styles.pressed]}
          >
            <Ionicons
              color={colors.primaryBrandBlue}
              name="call-outline"
              size={20}
            />
          </Pressable>
        </View>


        {rental.status !== 'active' && rental.status !== 'confirmed' && rental.status !== 'completed' && <View style={styles.statusCard}>
          <View style={styles.statusIconContainer}>
            <Image
              resizeMode="contain"
              source={presentation.icon}
              style={[styles.statusIcon, { tintColor: colors.primaryDark }]}
            />
          </View>
          <View style={styles.statusCopy}>

            <Text style={[styles.statusTitle, { color: colors.primaryDark }]}>
              {nextStep?.title ?? presentation.title}
            </Text>
            <Text style={styles.statusDescription}>
              {nextStep?.description ?? presentation.description}
            </Text>
          </View>
        </View>}

        <View onLayout={event => setHandoverY(event.nativeEvent.layout.y)}><RentalHandoverCard key={`handover-${rental.id}`} rentalId={rental.id} role="renter" /></View>

        <Text style={styles.sectionTitle}>Rental details</Text>
        <View style={styles.dateRow}>
          <View style={styles.dateColumn}>
            <Text style={[styles.detailLabel, { color: colors.orange }]}>Pickup</Text>
            <Text style={styles.dateValue}>{rental.pickupDate}</Text>
            <Text style={styles.detailHelper}>{rental.pickupTime}</Text>
          </View>
          <View style={styles.dateColumn}>
            <Text style={[styles.detailLabel, { color: colors.orange }]}>Return</Text>
            <Text style={styles.dateValue}>{rental.endDate}</Text>
            <Text style={styles.detailHelper}>{rental.endTime}</Text>
          </View>
        </View>
        <View style={styles.detailsGrid}>
          <DetailCell
            icon={durationIcon}
            label="Duration"
            value={rental.durationLabel}
          />
          <DetailCell
            icon={deliveryIcon}
            label="Handover"
            value={rental.pickupType}
          />
          <DetailCell
            icon={driverIcon}
            label="Driving option"
            value={rental.driver}
          />
          <DetailCell
            icon={completedIcon}
            label="Insurance"
            value={rental.insured}
          />
        </View>

        <Text style={styles.sectionTitle}>{['Delivery', 'Delivered'].includes(rental.pickupType) ? 'Delivery location' : 'Pickup location'}</Text>
        {rental.handoverCoordinate ? <BookingLocationCard
          key={`location-${rental.id}`}
          readOnly
          delivery={['Delivery', 'Delivered'].includes(rental.pickupType)}
          pickup={rental.handoverCoordinate}
          pickupLabel={rental.pickupLocation}
          value={rental.handoverCoordinate}
          address={rental.pickupLocation}
        /> : <Text style={styles.locationValue}>{rental.pickupLocation}</Text>}

        <Text style={styles.sectionTitle}>Payment summary</Text>
        <View style={styles.paymentCard}>
          <View style={styles.paymentHeader}>
            <View style={styles.walletIconContainer}>
              <Image source={walletIcon} style={styles.walletIcon} />
            </View>
            <View>
              <Text style={styles.paymentHeaderTitle}>Booking payment</Text>
              <Text style={styles.paymentHeaderSubtitle}>
                Reference {rental.bookingReference}
              </Text>
            </View>
          </View>
          {paymentRows.map((row) => (
            <PaymentRow
              key={row.label}
              emphasized={row.emphasized}
              label={row.label}
              value={row.value}
              valueColor={
                row.value === 'Paid in full' || row.value === 'Returned'
                  ? colors.success
                  : undefined
              }
            />
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={onContactSupport}
          style={({ pressed }) => [styles.supportCard, pressed && styles.pressed]}
        >
          <View style={styles.supportIcon}>
            <Image
              resizeMode="contain"
              source={logoBlue}
              style={styles.supportLogo}
            />
          </View>
          <View style={styles.supportCopy}>
            <Text style={styles.supportTitle}>Need help with this rental?</Text>
            <Text style={styles.supportText}>Contact G-Rides support</Text>
          </View>
          <Ionicons
            color={colors.primaryBrandBlue}
            name="chevron-forward"
            size={19}
          />
        </Pressable>
        </View>
      </ScrollView>

      {notice && (
        <View style={styles.notice}>
          <Ionicons color={colors.white} name="information-circle" size={20} />
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      )}

      <SafeAreaView edges={['bottom']} style={styles.footerSafeArea}>
        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            onPress={onViewCar}
            style={({ pressed }) => [
              styles.viewCarButton,
              pressed && styles.pressed,
            ]}
          >
            <Image source={carIcon} style={styles.viewCarIcon} />
            <Text style={styles.viewCarText}>View car</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={handlePrimaryAction}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>
              {rental.status === 'active' ? 'View return' : rental.status === 'confirmed' ? 'View handover' : rental.status === 'completed' ? 'View receipt' : presentation.actionLabel}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <PaymentMethodSheet
        summary={{ image: rental.vehicle.image, carName: `${rental.vehicle.brand} ${rental.vehicle.model}`, pickup: `${rental.pickupDate}, ${rental.pickupTime}`, location: rental.pickupLocation, amount: formatMoney(amountDue) }}
        live
        ready={payment.ready}
        paymentState={payment.state}
        paymentError={payment.error}
        providerMethod={payment.method}
        ussdCode={payment.ussdCode}
        failureCode={payment.failureCode}
        paymentReference={payment.reference}
        onRetryPayment={payment.retry}
        onViewRental={() => setIsPaymentSheetVisible(false)}
        amount={formatMoney(amountDue)}
        bookingReference={rental.bookingReference}
        onClose={() => setIsPaymentSheetVisible(false)}
        onContinue={completePaymentMethodSelection}
        onActivity={() => onManageRental?.()}
        visible={isPaymentSheetVisible}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bookingHero: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, borderRadius: 20, backgroundColor: colors.surfaceGray, marginBottom: 14 },
  carImage: { width: 140, height: 112, marginVertical: 0 },
  detailsSheet: { flexGrow: 1, backgroundColor: colors.white, paddingHorizontal: layout.screenGutter, paddingTop: 14, paddingBottom: 32 },
  identityRow: { alignItems: 'flex-start', gap: 7 },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateColumn: { flex: 1, minWidth: 0, padding: 14, borderRadius: 16, backgroundColor: colors.backgroundLight },
  dateDivider: { width: 1, backgroundColor: colors.orange + '25' },
  dateValue: { fontFamily: fonts.semiBold, color: colors.orange, fontSize: 18, lineHeight: 25, marginTop: 8 },
  nextStepLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.white, marginBottom: 7 },
  nextStepDescription: { color: colors.white, fontSize: 14, lineHeight: 22 },
  screen: {
    flex: 1,
    backgroundColor: colors.backgroundLight,
  },
  headerSafeArea: { backgroundColor: colors.backgroundLight, },
  header: {
    height: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenGutter,
  },
  headerTitle: {
    color: colors.primaryDark,
    fontFamily: fonts.semiBold,
    fontSize: 18,
    fontWeight: '600',
  },
  headerSpacer: {
    width: 42,
    height: 42,
  },
  content: { flexGrow: 1, },
  vehicleImage: { width: '100%', height: 215, },
  vehicleCopy: { flex: 1, minWidth: 0, gap: 7 },
  statusBadge: { minHeight: 28, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, gap: 6, },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    fontWeight: '500',
  },
  vehicleName: { color: colors.primaryDark, fontFamily: fonts.semiBold, fontSize: 16, lineHeight: 23 },
  reference: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: 12, },
  statusCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, padding: 12, marginTop: 12, backgroundColor: colors.backgroundLight },
  statusIconContainer: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: colors.backgroundLight,
  },
  statusIcon: {
    width: 21,
    height: 21,
  },
  statusCopy: {
    minWidth: 0,
    flex: 1,
  },
  statusTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    fontWeight: '600',
  },
  statusDescription: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  ratingCard: { alignItems: 'flex-start', gap: 16, borderRadius: 18, backgroundColor: colors.backgroundLight, padding: 16, marginTop: 20, },
  ratingTitle: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    fontWeight: '600',
  },
  ratingSubtitle: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 3,
  },
  stars: {
    flexDirection: 'row',
    gap: 2,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 17,
    fontWeight: '600',
    marginTop: 27,
    marginBottom: 13,
  },
  detailsGrid: { marginTop: 12, backgroundColor: colors.backgroundLight, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 5 },
  detailCell: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, },
  detailIconContainer: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: '#EDF4FE',
  },
  detailIcon: {
    width: 21,
    height: 21,
    tintColor: colors.primaryBrandBlue,
  },
  detailCellCopy: { minWidth: 0, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, },
  detailLabel: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: 13, flexShrink: 1, },
  detailValue: { color: colors.textPrimary, fontFamily: fonts.medium, fontSize: 14, lineHeight: 21, flexShrink: 1, textAlign: 'right', },
  detailHelper: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: 13, marginTop: 5, },
  locationCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8, },
  locationIconContainer: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: '#EDF4FE',
  },
  locationCopy: {
    minWidth: 0,
    flex: 1,
  },
  locationLabel: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  locationValue: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 3,
  },
  locationHelper: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 15,
    marginTop: 5,
  },
  locationAction: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: '#EDF4FE',
  },
  paymentCard: { padding: 16, borderRadius: 18, backgroundColor: colors.backgroundLight },
  paymentHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 16, },
  walletIconContainer: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: '#EDF4FE',
  },
  walletIcon: {
    width: 22,
    height: 22,
    tintColor: colors.primaryBrandBlue,
  },
  paymentHeaderTitle: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    fontWeight: '600',
  },
  paymentHeaderSubtitle: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 2,
  },
  paymentRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 10 },
  totalPaymentRow: {
    minHeight: 47,
  },
  paymentLabel: {
    flex: 1,
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  totalPaymentLabel: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontWeight: '600',
  },
  paymentValue: {
    flexShrink: 1,
    textAlign: 'right',
    color: colors.textPrimary,
    fontSize: 12.5,
     ...moneyText },
  totalPaymentValue: {
    color: colors.primaryBrandBlue,
    fontSize: 15,
     ...moneyText },
  ownerCard: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, },
  ownerImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  ownerCopy: {
    minWidth: 0,
    flex: 1,
  },
  ownerName: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 15,
    fontWeight: '600',
  },
  ownerRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  ownerRatingText: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  ownerAction: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: '#EDF4FE',
  },
  supportCard: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, backgroundColor: colors.backgroundLight, padding: 14, marginTop: 28, },
  supportIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#EDF4FE',
  },
  supportLogo: {
    width: 28,
    height: 28,
  },
  supportCopy: {
    minWidth: 0,
    flex: 1,
  },
  supportTitle: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    fontWeight: '600',
  },
  supportText: {
    color: colors.primaryBrandBlue,
    fontFamily: fonts.medium,
    fontSize: 12,
    fontWeight: '500',
    marginTop: 3,
  },
  notice: {
    position: 'absolute',
    zIndex: 20,
    right: layout.screenGutter,
    bottom: 104,
    left: layout.screenGutter,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 13,
    paddingVertical: 9,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    ...androidShadow(10),
  },
  noticeText: {
    flex: 1,
    color: colors.white,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  footerSafeArea: { backgroundColor: colors.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderGray, },
  footer: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: layout.screenGutter,
    paddingVertical: 12,
  },
  viewCarButton: { minHeight: 52, flex: 0.82, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 28, backgroundColor: '#EDF4FE', paddingHorizontal: 12, paddingVertical: 12, },
  viewCarIcon: {
    width: 20,
    height: 20,
    tintColor: colors.primaryBrandBlue,
  },
  viewCarText: {
    color: colors.primaryBrandBlue,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    fontWeight: '600',
  },
  primaryButton: { minHeight: 52, flex: 1.18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 28, backgroundColor: colors.primaryBrandBlue, paddingHorizontal: 16, paddingVertical: 12, },
  primaryButtonText: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 14, flexShrink: 1, textAlign: 'center', },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.99 }],
  },
});
