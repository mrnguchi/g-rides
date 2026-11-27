import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  Image,
  Alert,
  AccessibilityInfo,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  ScrollView,
  TextInput,
  useWindowDimensions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useScreenBackNavigation } from '../hooks/useScreenBackNavigation';
import { colors, fonts, layout, moneyText } from '../theme';
import { useProfile } from '../contexts/ProfileContext';
import { normalizePhone, localCameroonPhone } from '../utils/authInput';
import { AuthKeyboardToolbar, AUTH_KEYBOARD_TOOLBAR_ID } from './AuthKeyboardToolbar';
import { PaymentResult, type PaymentScreenState, type PaymentFailureCode } from './PaymentResult';

export type PaymentMethod = 'mtnMomo' | 'orangeMoney';

type PaymentMethodSheetProps = {
  summary?: import('react').ComponentProps<typeof PaymentResult>['summary'];
  live?: boolean;
  ready?: boolean;
  paymentError?: string;
  providerMethod?: string;
  ussdCode?: string;
  amount: string;
  bookingReference: string;
  onClose: () => void;
  onContinue: (method: PaymentMethod, phone: string) => void | Promise<void>;
  visible: boolean;
  paymentState?: PaymentScreenState;
  failureCode?: PaymentFailureCode;
  paymentReference?: string;
  onActivity?: () => void;
  onViewRental?: () => void;
  onRetryPayment?: () => void;
};

const mtnMomoIcon = require('../../assets/images/momo.jpeg');
const orangeMoneyIcon = require('../../assets/images/orange-money.png');

const methods: Array<{
  icon: number;
  id: PaymentMethod;
  label: string;
}> = [
  {
    icon: mtnMomoIcon,
    id: 'mtnMomo',
    label: 'MTN MoMo',
  },
  {
    icon: orangeMoneyIcon,
    id: 'orangeMoney',
    label: 'Orange Money',
  },
];

export function PaymentMethodSheet({
  summary,
  ussdCode,
  live = false, ready = true, paymentError, providerMethod,
  amount,
  bookingReference,
  onClose,
  onContinue,
  visible,
  paymentState,
  failureCode,
  paymentReference,
  onActivity,
  onViewRental,
  onRetryPayment,
}: PaymentMethodSheetProps) {
  const { profile } = useProfile();
  const { height } = useWindowDimensions();
  const [phone, setPhone] = useState('');
  const [localState, setLocalState] = useState<PaymentScreenState>();
  const resultState = live ? paymentState : paymentState ?? localState;
  const submissionLocked = useRef(false);
  const [showCancelConfirmation, setShowCancelConfirmation] = useState(false);
  const afterExit = useRef<(() => void) | undefined>(undefined);
  const [error, setError] = useState('');
  const edited = useRef(false);
  const reduceMotion = useRef(false);
  const [selectedMethod, setSelectedMethod] =
    useState<PaymentMethod>();
  const requestClose = (afterClose?: () => void) => {
    if (showCancelConfirmation) { setShowCancelConfirmation(false); afterExit.current = undefined; return; }
    const leave = () => { onClose(); afterClose?.(); };
    if (resultState && ['starting', 'review', 'processing', 'pending', 'offline'].includes(resultState)) {
      afterExit.current = afterClose;
      setShowCancelConfirmation(true);
      return;
    }
    leave();
  };
  const backGestureHandlers = useScreenBackNavigation(() => requestClose(), visible);

  useEffect(() => {
    setShowCancelConfirmation(false);
    afterExit.current = undefined;
    if (visible) {
      setError('');
      edited.current = false;
    }
  }, [visible]);

  useEffect(() => {
    setLocalState(undefined);
    setSelectedMethod(undefined);
    submissionLocked.current = false;
  }, [bookingReference]);

  useEffect(() => {
    if (paymentState !== undefined || localState !== 'processing') return;
    // A slow response is unresolved, never a reason to create another charge.
    const timer = setTimeout(() => setLocalState('pending'), 45000);
    return () => clearTimeout(timer);
  }, [localState, paymentState]);

  const previewStates = __DEV__ && !live && paymentState === undefined ? () => {
    Alert.alert('Payment UI previews', 'These previews do not charge a wallet or change the booking.', [
      ...(['success', 'failed', 'expired', 'pending', 'offline', 'processing'] as const).map(state => ({
        text: state.charAt(0).toUpperCase() + state.slice(1), onPress: () => setLocalState(state),
      })),
      { text: 'Close', style: 'cancel' as const },
    ]);
  } : undefined;

  useEffect(() => {
    if (visible && !edited.current) setPhone(localCameroonPhone(profile?.phone ?? ''));
  }, [visible, profile?.phone]);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { reduceMotion.current = value; });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { reduceMotion.current = value; });
    return () => subscription.remove();
  }, []);

  const selectMethod = (method: PaymentMethod) => {
    if (method === selectedMethod) return;
    Keyboard.dismiss();
    if (!reduceMotion.current) LayoutAnimation.configureNext(LayoutAnimation.create(260, 'easeInEaseOut', 'opacity'));
    setSelectedMethod(method);
    setError('');
  };

  const continuePayment = async () => {
    if (!selectedMethod || submissionLocked.current || !ready) return;
    let normalized: string;
    try { normalized = normalizePhone(phone); }
    catch { setError('Enter a valid payment phone number.'); return; }
    Keyboard.dismiss();
    submissionLocked.current = true;
    setLocalState('processing');
    try { await onContinue(selectedMethod, normalized); }
    catch { setLocalState('pending'); }
    finally { if (live) submissionLocked.current = false; }
  };

  return (
    <Modal
      animationType="fade"
      onRequestClose={() => requestClose()}
      presentationStyle="overFullScreen"
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={styles.modalRoot} {...backGestureHandlers}>
        <StatusBar style="light" />
        <Pressable
          accessibilityLabel="Close payment methods"
          accessibilityRole="button"
          onPress={() => requestClose()}
          style={styles.backdrop}
        />

        <KeyboardAvoidingView
          pointerEvents={showCancelConfirmation ? 'none' : 'auto'}
          accessibilityElementsHidden={showCancelConfirmation}
          importantForAccessibility={showCancelConfirmation ? 'no-hide-descendants' : 'auto'}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <SafeAreaView edges={['bottom']} style={[styles.sheetSafeArea, { maxHeight: height * 0.88, height: resultState ? height * 0.88 : undefined }]}>
          <ScrollView contentContainerStyle={resultState ? { flexGrow: 1 } : undefined} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={[styles.sheet, resultState && { flexGrow: 1 }]}>
            <View style={styles.handle} />
            {resultState ? <>
              <View style={styles.waitingHeader}>
                <Pressable accessibilityRole="button" accessibilityLabel="Close payment confirmation" onPress={() => requestClose()} style={styles.closeButton}>
                  <Ionicons color={colors.textPrimary} name="close" size={28} />
                </Pressable>
              </View>
              <PaymentResult state={resultState} failureCode={failureCode}
                code={ussdCode || ((providerMethod ? providerMethod === 'ORANGE' : selectedMethod === 'orangeMoney') ? '#150*50#' : '*126#')}
                summary={summary}
                onActivity={() => requestClose(onActivity)}
                onViewRental={() => { onClose(); onViewRental?.(); }}
                retryAllowed={!live || !!onRetryPayment}
                onRetry={() => {
                  if (live || paymentState !== undefined) { onRetryPayment?.(); return; }
                  submissionLocked.current = false;
                  setLocalState(undefined);
                  setError('');
                }}
                onPreview={previewStates} />
            </> : <>
            <View style={styles.header}>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>Payment method</Text>
              </View>
              <Pressable
                accessibilityLabel="Close payment methods"
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => requestClose()}
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons color={colors.textPrimary} name="close" size={28} />
              </Pressable>
            </View>

            <View style={styles.methodList}>
              {!!paymentError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{paymentError}</Text>}
              {!ready && <Text style={{ color: colors.textSecondary }}>Checking payment status…</Text>}
              {methods.map((method) => {
                const selected = selectedMethod === method.id;

                return (
                  <View key={method.id}>
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => selectMethod(method.id)}
                    style={({ pressed }) => [
                      styles.methodCard,
                      selected && styles.selectedMethodCard,
                      pressed && styles.pressedMethodCard,
                    ]}
                  >
                    <View
                      style={[
                        styles.methodIconContainer,
                        selected && styles.selectedMethodIconContainer,
                      ]}
                    >
                      <Image
                        resizeMode="contain"
                        source={method.icon}
                        style={styles.methodIcon}
                      />
                    </View>
                    <View style={styles.methodCopy}>
                      <Text style={styles.methodLabel}>{method.label}</Text>
                    </View>
                    <View
                      style={[
                        styles.radio,
                        selected && styles.selectedRadio,
                      ]}
                    >
                      {selected && <Ionicons name="checkmark" color={colors.white} size={14} />}
                    </View>
                  </Pressable>
                  {selected && <View style={styles.phoneSection}>
                    <Text style={styles.phoneLabel}>Which number will you pay with?</Text>
                    <TextInput
                      accessibilityLabel={`${method.label} payment phone number`}
                      value={phone}
                      onChangeText={value => { edited.current = true; setPhone(localCameroonPhone(value)); setError(''); }}
                      placeholder="6XX XXX XXX"
                      placeholderTextColor={colors.textSecondary}
                      keyboardType="phone-pad"
                      textContentType="telephoneNumber"
                      autoComplete="tel"
                      inputAccessoryViewID={AUTH_KEYBOARD_TOOLBAR_ID}
                      maxLength={24}
                      style={styles.phoneInput}
                    />
                    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                  </View>}
                  </View>
                );
              })}
            </View>

            <View style={styles.checkoutFooter}>
              <View style={styles.totalCopy}>
                <Text style={styles.amountLabel}>Total</Text>
                <Text style={styles.amount}>{amount}</Text>
              </View>
            <Pressable
              accessibilityRole="button"
              disabled={!selectedMethod || !ready}
              accessibilityState={{ disabled: !selectedMethod }}
              onPress={continuePayment}
              style={({ pressed }) => [
                styles.continueButton,
                !selectedMethod && { opacity: 0.45 },
                pressed && styles.continueButtonPressed,
              ]}
            >
              <Text style={styles.continueText}>Continue</Text>
            </Pressable>
            </View>
            </>}
          </View>
          </ScrollView>
          <AuthKeyboardToolbar />
        </SafeAreaView>
        </KeyboardAvoidingView>
        {showCancelConfirmation && <View style={styles.cancelOverlay} accessibilityViewIsModal>
          <View style={styles.cancelBackdrop} />
          <View style={styles.cancelCard}>
            <View style={styles.cancelIcon}><Ionicons name="close" size={28} color={colors.primaryBrandBlue} /></View>
            <Text accessibilityRole="header" style={styles.cancelTitle}>Confirm cancelation</Text>
            <Text style={styles.cancelDescription}>Close this payment screen? Your payment may still complete. Check Activity before paying again.</Text>
            <View style={styles.cancelActions}>
              <Pressable accessibilityRole="button" onPress={() => { setShowCancelConfirmation(false); afterExit.current = undefined; }} style={styles.keepWaiting}>
                <Text style={styles.keepWaitingText}>Keep waiting</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => {
                const next = afterExit.current;
                afterExit.current = undefined;
                setShowCancelConfirmation(false);
                onClose();
                next?.();
              }} style={styles.confirmExit}>
                <Text style={styles.confirmExitText}>Close screen</Text>
              </Pressable>
            </View>
          </View>
        </View>}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  cancelOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  cancelBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(15,23,42,0.45)' },
  cancelCard: { width: '100%', maxWidth: 360, backgroundColor: colors.white, borderRadius: 24, padding: 22, alignItems: 'center' },
  cancelIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.surfaceGray, justifyContent: 'center', alignItems: 'center' },
  cancelTitle: { fontFamily: fonts.semiBold, fontSize: 20, color: colors.textPrimary, marginTop: 16, textAlign: 'center' },
  cancelDescription: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 21, color: colors.textSecondary, marginTop: 10, textAlign: 'center' },
  cancelActions: { width: '100%', flexDirection: 'row', gap: 10, marginTop: 24 },
  keepWaiting: { flex: 1, minHeight: 48, borderRadius: 24, backgroundColor: colors.surfaceGray, padding: 10, alignItems: 'center', justifyContent: 'center' },
  keepWaitingText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.textPrimary },
  confirmExit: { flex: 1, minHeight: 48, borderRadius: 24, backgroundColor: colors.primaryBrandBlue, padding: 10, alignItems: 'center', justifyContent: 'center' },
  confirmExitText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.white },
  waitingHeader: { alignItems: 'flex-end' },
  waitingContent: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingTop: 22, paddingBottom: 45 },
  waitingTitle: { fontFamily: fonts.semiBold, fontSize: 21, color: colors.textPrimary, textAlign: 'center', marginTop: 28 },
  waitingText: { fontFamily: fonts.regular, fontSize: 15, color: colors.textSecondary, textAlign: 'center', lineHeight: 24, marginTop: 12, maxWidth: 290 },
  paymentCode: { fontFamily: fonts.semiBold, color: colors.primaryBrandBlue },
  phoneSection: { paddingHorizontal: 4, paddingTop: 14, paddingBottom: 6 },
  phoneLabel: { fontFamily: fonts.medium, fontSize: 12, color: colors.textPrimary, marginBottom: 8 },
  phoneInput: { minHeight: 50, borderRadius: 13, backgroundColor: '#FAFAFB', paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.medium, fontSize: 15, color: colors.textPrimary },
  error: { fontFamily: fonts.regular, fontSize: 12, color: colors.error, marginTop: 6 },
  checkoutFooter: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 28, paddingTop: 8 },
  totalCopy: { flex: 1, minWidth: 0, gap: 4 },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
  },
  sheetSafeArea: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.white,
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.white,
    paddingHorizontal: layout.screenGutter,
    paddingTop: 11,
    paddingBottom: 14,
  },
  handle: {
    width: 42,
    height: 5,
    alignSelf: 'center',
    borderRadius: 3,
    backgroundColor: colors.borderGray,
    marginBottom: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerCopy: {
    flex: 1,
  },
  eyebrow: {
    color: colors.primaryBrandBlue,
    fontFamily: fonts.semiBold,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  title: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 19,
    fontWeight: '600',
  },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: colors.surfaceGray,
  },
  amountCard: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 15,
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginTop: 20,
  },
  amountLabel: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  bookingReference: {
    color: colors.white,
    fontFamily: fonts.medium,
    fontSize: 11,
    fontWeight: '500',
    marginTop: 5,
  },
  amount: {
    color: colors.textPrimary,
    fontSize: 18,
     ...moneyText },
  sectionLabel: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 20,
    marginBottom: 10,
  },
  methodList: {
    gap: 10,
    marginTop: 22,
  },
  methodCard: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    backgroundColor: '#FAFAFB',
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  selectedMethodCard: {
    backgroundColor: colors.surfaceGray,
  },
  pressedMethodCard: {
    opacity: 0.78,
  },
  methodIconContainer: {
    width: 44,
    height: 44,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.surfaceGray,
  },
  selectedMethodIconContainer: {
    backgroundColor: colors.surfaceGray,
  },
  methodIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  methodCopy: {
    minWidth: 0,
    flex: 1,
  },
  methodLabel: {
    color: colors.textPrimary,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    fontWeight: '600',
  },
  methodDescription: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 10.5,
    marginTop: 4,
  },
  radio: {
    width: 21,
    height: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.borderGray,
    borderRadius: 11,
  },
  selectedRadio: {
    borderColor: colors.primaryBrandBlue,
    backgroundColor: colors.primaryBrandBlue,
  },
  radioDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.primaryBrandBlue,
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 17,
  },
  securityText: {
    color: colors.textSecondary,
    fontFamily: fonts.regular,
    fontSize: 10,
  },
  continueButton: {
    minHeight: 50,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 27,
    backgroundColor: colors.primaryBrandBlue,
  },
  continueButtonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
  continueText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.68,
  },
});
