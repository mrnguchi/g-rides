import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRentals } from '../contexts/RentalContext';
import { confirmRentalHandover } from '../services/rentals';
import { colors, fonts } from '../theme';
import Ionicons from '@expo/vector-icons/Ionicons';

const date = (value: string) => new Date(value).toLocaleString();
const money = (value: number) => `${value.toLocaleString()} XAF`;

/** Both workspaces use the same server state and actions. No optimistic lifecycle changes. */
export function RentalHandoverCard({ rentalId, role }: { rentalId: string; role: 'owner' | 'renter' }) {
  const { requests, ownerRequests, remember, refresh } = useRentals();
  const rental = (role === 'owner' ? ownerRequests : requests).find(item => item.id === rentalId);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [reporting, setReporting] = useState(false);
  const [problem, setProblem] = useState('');
  const [confirmation, setConfirmation] = useState<'handover' | 'return'>();
  const [now, setNow] = useState(Date.now);
  const trackingTime = rental?.lifecycle?.phase === 'active' || rental?.lifecycle?.phase === 'return_pending';
  useEffect(() => {
    if (!trackingTime) return;
    setNow(Date.now());
    // Time updates locally; the progress bar never triggers a server request.
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [trackingTime, rentalId]);
  if (!rental || rental.status !== 'confirmed') return null;
  const state = rental.lifecycle;
  const phase = state?.phase ?? 'awaiting_handover';
  const startedAt = Date.parse(state?.started_at ?? '');
  const endsAt = Date.parse(rental.endsAt);
  const showProgress = trackingTime && Number.isFinite(startedAt) && Number.isFinite(endsAt);
  // A late handover can start after the scheduled return; it is already due.
  const progress = endsAt <= startedAt ? 1 : Math.max(0, Math.min(1, (now - startedAt) / (endsAt - startedAt)));
  const minutesLeft = Math.max(0, Math.ceil((endsAt - now) / 60_000));
  const timeLeft = minutesLeft >= 1440 ? `${Math.floor(minutesLeft / 1440)}d ${Math.floor(minutesLeft % 1440 / 60)}h left`
    : minutesLeft >= 60 ? `${Math.floor(minutesLeft / 60)}h ${minutesLeft % 60}m left` : `${minutesLeft}m left`;
  const action = phase === 'awaiting_handover' ? 'handover' : 'return';
  const ownConfirmed = action === 'handover' ? state?.[`${role}_handover_at`] : state?.[`${role}_return_at`];
  const other = role === 'owner' ? 'renter' : 'owner';
  const label = action === 'handover' ? 'Confirm handover' : role === 'owner' ? 'Accept return' : 'Confirm return';
  const title = { awaiting_handover: 'Vehicle handover', active: 'Active rental', return_pending: 'Return confirmation', disputed: 'Problem reported', completed: 'Rental completed' }[phase];
  const update = async (next: 'handover' | 'return' | 'report') => {
    if (lock.current) return;
    lock.current = true; setSaving(true); setError('');
    try { remember(await confirmRentalHandover(rentalId, next, next === 'report' ? problem.trim() : undefined)); setReporting(false); setConfirmation(undefined); void refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save your confirmation. Try again.'); }
    finally { lock.current = false; setSaving(false); }
  };
  const receipt = state?.receipt;
  const receiptText = receipt ? [
    'G-Rides — Final rental receipt', rental.vehicle.title, `Receipt ${receipt.reference}`,
    `Issued: ${date(receipt.issuedAt)}`, `Booked: ${date(receipt.bookedPickup)} – ${date(receipt.bookedReturn)}`,
    `Handover: ${date(receipt.startedAt)}`, `Renter returned: ${date(receipt.renterReturnedAt)}`, `Owner accepted: ${date(receipt.ownerAcceptedAt)}`,
    `Rental: ${money(receipt.rentalAmount)}`, `Driver: ${money(receipt.chauffeurAmount)}`, `Delivery: ${money(receipt.deliveryAmount)}`,
    `Deposit collected: ${money(receipt.deposit)}`, `Total paid: ${money(receipt.totalPaid)}`, `Deposit: ${receipt.depositStatus}`,
  ].join('\n') : '';
  return <View style={s.card}>
    <View style={s.heading}><View style={s.stepIcon}>
      {phase === 'completed' || phase === 'disputed'
        ? <Ionicons name={phase === 'completed' ? 'checkmark-circle-outline' : 'alert-circle-outline'} size={23} color={colors.orange} />
        : <Image
            source={phase === 'active' ? require('../../assets/images/car (1).png') : require('../../assets/images/hand-over.png')}
            resizeMode="contain"
            style={[s.handoverIcon, phase === 'active' && { tintColor: colors.orange }]}
          />}
    </View><View style={{ flex: 1 }}>{phase !== 'active' && <Text style={s.eyebrow}>{phase === 'completed' ? 'ALL DONE' : phase === 'disputed' ? 'NEEDS ATTENTION' : 'NEXT STEP'}</Text>}<Text style={s.title}>{title}</Text></View></View>
    {showProgress && <View style={s.progressSection}>
      <View style={s.progressLabels}><Text style={s.progressLabel}>Rental time</Text><Text style={s.progressValue}>{now >= endsAt ? 'Return due' : timeLeft}</Text></View>
      <View accessibilityRole="progressbar" accessibilityLabel="Rental time elapsed" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }} style={s.progressTrack}>
        <View style={[s.progressFill, { width: `${progress * 100}%` }]} />
      </View>
      <Text style={s.progressLabel}>Return by {date(rental.endsAt)}</Text>
    </View>}
    {phase === 'disputed' ? <><Text style={s.copy}>{state?.problem}</Text><Text style={s.copy}>Completion is paused. Contact support to resolve the reported problem.</Text></>
      : phase === 'completed' && receipt ? <>
        <Text style={s.copy}>Both parties confirmed the return.</Text>
        <Text style={s.title}>Final receipt</Text>
        <Text style={s.copy}>{rental.vehicle.title}</Text>
        <Text style={s.copy}>{date(receipt.bookedPickup)} – {date(receipt.bookedReturn)}</Text>
        <Text style={s.copy}>Rental: {money(receipt.rentalAmount)}</Text>
        {receipt.chauffeurAmount > 0 && <Text style={s.copy}>Driver: {money(receipt.chauffeurAmount)}</Text>}
        {receipt.deliveryAmount > 0 && <Text style={s.copy}>Delivery: {money(receipt.deliveryAmount)}</Text>}
        <Text style={s.copy}>Deposit: {money(receipt.deposit)} · {receipt.depositStatus}</Text>
        <Text style={s.title}>Paid {money(receipt.totalPaid)}</Text>
        <Pressable accessibilityRole="button" style={s.button} onPress={() => void Share.share({ message: receiptText }).catch(() => setError('Could not share the receipt. Try again.'))}><Text style={s.buttonText}>Share receipt</Text></Pressable>
      </> : <>
        <Text style={s.copy}>{ownConfirmed ? `Confirmed. Waiting for the ${other}.` : action === 'handover' ? 'Car handed over? Confirm below to start together.' : role === 'owner' ? 'Check the car, then accept its return.' : 'Confirm once you’ve returned the car.'}</Text>
        <View style={s.participants}>{(['owner', 'renter'] as const).map(participant => {
          const done = action === 'handover' ? state?.[`${participant}_handover_at`] : state?.[`${participant}_return_at`];
          return <View key={participant} style={s.participant}><Ionicons name={done ? 'checkmark-circle' : 'time-outline'} size={17} color={done ? colors.success : colors.textSecondary} /><Text style={s.participantText}>{participant === role ? 'You' : participant === 'owner' ? 'Owner' : 'Renter'} · {done ? 'Confirmed' : 'Waiting'}</Text></View>;
        })}</View>
        {!!state?.renter_return_at && <Text style={s.copy}>Return recorded: {date(state.renter_return_at)}</Text>}
        {confirmation ? <View><Text style={s.copy}>{confirmation === 'handover' ? 'Has the car been handed over?' : role === 'owner' ? 'Accept the car’s condition and confirm its return?' : 'Have you returned the car to the owner?'}</Text>
          <Pressable disabled={saving} accessibilityRole="button" style={s.button} onPress={() => void update(confirmation)}><Text style={s.buttonText}>{saving ? 'Saving…' : label}</Text></Pressable>
          <Pressable disabled={saving} style={s.link} onPress={() => setConfirmation(undefined)}><Text style={s.linkText}>Not yet</Text></Pressable></View>
          : !ownConfirmed && !reporting && <Pressable accessibilityRole="button" disabled={saving} style={s.button} onPress={() => setConfirmation(action)}><Text style={s.buttonText}>{label}</Text></Pressable>}
        {role === 'owner' && ['active', 'return_pending'].includes(phase) && <>
          {reporting ? <><TextInput accessibilityLabel="Describe the return problem" value={problem} onChangeText={setProblem} multiline maxLength={1000} editable={!saving} style={s.input} placeholder="Describe the problem" />
            <Pressable accessibilityRole="button" disabled={saving || problem.trim().length < 10} style={s.button} onPress={() => void update('report')}><Text style={s.buttonText}>{saving ? 'Saving…' : 'Submit report'}</Text></Pressable>
            <Pressable disabled={saving} style={s.link} onPress={() => setReporting(false)}><Text style={s.linkText}>Cancel</Text></Pressable></>
            : <Pressable disabled={saving} accessibilityRole="button" style={s.link} onPress={() => { setConfirmation(undefined); setReporting(true); }}><Text style={s.linkText}>Report a problem</Text></Pressable>}
        </>}
      </>}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </View>;
}
const s = StyleSheet.create({
  progressSection: { gap: 8, marginVertical: 4 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  progressLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  progressValue: { fontFamily: fonts.medium, fontSize: 12, color: colors.primaryDark },
  progressTrack: { height: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.borderGray },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: colors.orange },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepIcon: { width: 44, height: 44, borderRadius: 15, backgroundColor: colors.orange + '14', alignItems: 'center', justifyContent: 'center' },
  handoverIcon: { width: 28, height: 28 },
  eyebrow: { fontFamily: fonts.medium, fontSize: 10, letterSpacing: 0.8, color: colors.orange, marginBottom: 4 },
  participants: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  participant: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 9 },
  participantText: { fontFamily: fonts.medium, fontSize: 12, color: colors.primaryDark },
  card: { padding: 18, borderRadius: 20, backgroundColor: colors.backgroundLight, marginVertical: 18, gap: 10 },
  title: { fontFamily: fonts.semiBold, color: colors.primaryDark, fontSize: 17 },
  copy: { fontFamily: fonts.regular, color: colors.textSecondary, fontSize: 14, lineHeight: 22 },
  button: { backgroundColor: colors.primaryBrandBlue, borderRadius: 24, padding: 14, alignItems: 'center', marginTop: 12 },
  buttonText: { fontFamily: fonts.semiBold, color: colors.white, fontSize: 14 },
  link: { padding: 12, alignItems: 'center' }, linkText: { color: colors.primaryBrandBlue, fontFamily: fonts.medium },
  input: { minHeight: 100, padding: 12, backgroundColor: colors.white, borderRadius: 12, color: colors.primaryDark, textAlignVertical: 'top' },
  error: { color: colors.error, fontSize: 13 },
});
