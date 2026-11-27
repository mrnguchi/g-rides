import Ionicons from '@expo/vector-icons/Ionicons';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { useEffect, useRef } from 'react';
import { CarCardImage } from './CarCardImage';
import { colors, fonts } from '../theme';
import { CircleLoader } from './CircleLoader';

export type PaymentScreenState = 'starting' | 'review' | 'processing' | 'pending' | 'offline' | 'success' | 'failed' | 'expired';
export type PaymentFailureCode = 'insufficient_funds' | 'declined' | 'invalid_number' | 'limit_exceeded' | 'unavailable' | 'provider_authentication_failed' | 'provider_rejected' | 'test_number_required';
const failureMessages: Record<PaymentFailureCode, string> = {
  insufficient_funds: 'Your wallet has insufficient funds.',
  declined: 'The payment was declined.',
  invalid_number: 'Check your mobile money number.',
  limit_exceeded: 'Your wallet transaction limit was reached.',
  unavailable: 'The payment could not be completed.',
  test_number_required: 'This app is connected to CamPay’s test environment. Use a test number from your CamPay dashboard. Personal numbers require live payments.',
  provider_rejected: 'The payment request was not accepted. Check your number and selected network, then try again.',
  provider_authentication_failed: 'The payment service could not start your request. No phone approval request was created. Please try again later.',
};

type Props = {
  summary?: { image: ImageSourcePropType; carName: string; pickup: string; location: string; amount: string };
  state: PaymentScreenState;
  code: string;
  failureCode?: PaymentFailureCode;
  onRetry: () => void;
  onActivity: () => void;
  onViewRental: () => void;
  onPreview?: () => void;
  retryAllowed?: boolean;
};

export function PaymentResult({ state, code, summary, failureCode, onRetry, onActivity, onViewRental, onPreview, retryAllowed = true }: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let disposed = false;
    if (state === 'success') void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (disposed || reduced) return;
      scale.setValue(0.7);
      Animated.spring(scale, { toValue: 1, friction: 6, useNativeDriver: true }).start();
    }).catch(() => {});
    return () => { disposed = true; scale.stopAnimation(); scale.setValue(1); };
  }, [state, scale]);
  const failed = state === 'failed' || state === 'expired';
  const title = {
    starting: 'Sending payment request', review: 'Payment confirmation pending',
    processing: 'Confirm your payment', pending: 'Confirmation is taking longer',
    offline: 'Connection lost', success: 'Booking confirmed',
    failed: failureCode === 'test_number_required' ? 'Test number required' : 'Payment unsuccessful', expired: 'Request expired',
  }[state];
  const description = {
    starting: 'Please wait while we contact your mobile money provider.',
    review: 'Your payment status is being verified. View the latest update in Activity before starting another payment.',
    pending: 'We haven’t received a final payment update yet. Check Activity before trying again.',
    offline: 'If you approved the payment, check Activity when you’re back online. Don’t pay again yet.',
    success: 'Payment received. You’re ready for pickup.',
    failed: failureCode ? failureMessages[failureCode] : 'The payment was not completed. You can try again.',
    expired: 'This payment request has expired. You can try again.',
  };

  return <View style={styles.container}>
    <View style={styles.content}>
      <Pressable disabled={!onPreview} onLongPress={onPreview} accessibilityLabel={onPreview ? 'Hold to preview payment states' : undefined}>
        {['starting','processing','pending'].includes(state) ? <CircleLoader size={80} strokeWidth={5} accessibilityLabel="Awaiting payment confirmation" />
          : <Animated.View style={[styles.icon, { transform: [{ scale }], backgroundColor: state === 'success' ? '#EAF7EF' : failed ? '#FFF3ED' : colors.surfaceGray }]}>
            <Ionicons name={state === 'review' ? 'time-outline' : state === 'success' ? 'checkmark' : state === 'offline' ? 'cloud-offline-outline' : state === 'expired' ? 'time-outline' : 'close'}
              size={40} color={state === 'success' ? colors.success : failed ? colors.orange : colors.textSecondary} />
          </Animated.View>}
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Text accessibilityLiveRegion="polite" style={styles.description}>
        {state === 'processing' ? 'Approve the mobile money request on your phone to complete payment.' : description[state]}
      </Text>
      {['starting','processing','pending'].includes(state) && <View style={styles.confirmInstructions}>
        <Ionicons name="phone-portrait-outline" size={21} color={colors.primaryBrandBlue} />
        <View style={{flex:1}}><Text style={styles.confirmLabel}>Confirm on your phone</Text><Text style={styles.confirmCopy}>Dial <Text selectable style={styles.code}>{code}</Text> to approve the payment request.</Text></View>
      </View>}
      {state === 'success' && summary && <View style={styles.summary}>
        <View style={styles.carRow}><CarCardImage source={summary.image} style={{ width: 100, height: 74, marginVertical: 0 }} /><View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.carName}>{summary.carName}</Text><Text style={styles.detail}>Paid {summary.amount}</Text></View></View>
        <Text style={styles.detail}>Pickup · {summary.pickup}</Text>
        <Text numberOfLines={1} ellipsizeMode="tail" style={styles.detail}>{summary.location}</Text>
      </View>}
    </View>
    <Pressable accessibilityRole="button" onPress={state === 'success' ? onViewRental : failed && retryAllowed ? onRetry : onActivity}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.8 }]}>
      <Text style={styles.buttonText}>{state === 'success' ? 'View rental' : failed && retryAllowed ? 'Try again' : 'Check Activity'}</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  confirmInstructions: {alignSelf:'stretch',flexDirection:'row',alignItems:'center',gap:12,padding:16,borderRadius:20,backgroundColor:colors.backgroundLight,marginTop:22,maxWidth:340},
  confirmLabel: {fontFamily:fonts.medium,fontSize:12,color:colors.primaryDark},
  confirmCopy: {fontFamily:fonts.regular,fontSize:13,lineHeight:21,color:colors.textSecondary,marginTop:4},
  summary: { alignSelf: 'stretch', backgroundColor: colors.backgroundLight, borderRadius: 20, padding: 16, marginTop: 24, gap: 7 },
  carRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  carName: { color: colors.primaryDark, fontFamily: fonts.semiBold, fontSize: 15 },
  detail: { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: 13 },
  container: { minHeight: 390, flexGrow: 1 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingTop: 24, paddingBottom: 38 },
  icon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.semiBold, fontSize: 21, color: colors.textPrimary, textAlign: 'center', marginTop: 26 },
  description: { fontFamily: fonts.regular, fontSize: 14, color: colors.textSecondary, lineHeight: 22, textAlign: 'center', marginTop: 12, maxWidth: 300 },
  code: { color: colors.primaryBrandBlue, fontFamily: fonts.semiBold },
  reference: { fontFamily: fonts.regular, fontSize: 11, color: colors.textSecondary, marginTop: 22 },
  button: { minHeight: 50, borderRadius: 25, backgroundColor: colors.primaryBrandBlue, alignItems: 'center', justifyContent: 'center', padding: 12 },
  buttonText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.white },
});
