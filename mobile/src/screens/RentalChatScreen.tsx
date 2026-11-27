import { CircleLoader } from '../components/CircleLoader';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Crypto from 'expo-crypto';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRentals } from '../contexts/RentalContext';
import { authenticatedRequest } from '../services/auth';
import { getRental, rentalView, type Rental } from '../services/rentals';
import { BookingProfilePhoto } from '../components/BookingProfilePhoto';
import { CarCardImage } from '../components/CarCardImage';
import { colors, fonts } from '../theme';
import { useScreenBackNavigation } from '../hooks/useScreenBackNavigation';

type Message = { id: string; senderId: string; text: string; sentAt: string };
const call = <T,>(id: string, suffix = '', body?: unknown) => authenticatedRequest<T>(`requests/${id}/messages${suffix}`, body, { resource: 'rentals' });

/** One persisted conversation per rental, shared by the owner and renter. */
export function RentalChatScreen({ rentalId, role, onBack }: { rentalId: string; role: 'owner' | 'renter'; onBack: () => void }) {
  const backGestureHandlers = useScreenBackNavigation(onBack);
  const { requests, ownerRequests, userId } = useRentals();
  const cachedRental = (role === 'owner' ? ownerRequests : requests).find(item => item.id === rentalId);
  const [savedRental, setSavedRental] = useState<Rental>();
  const rental = cachedRental ?? (savedRental?.id === rentalId ? savedRental : undefined);
  useEffect(() => { let active=true; if(!cachedRental) void getRental(rentalId).then(value=>{if(active)setSavedRental(value);}).catch(()=>{if(active)setError('Could not load this booking. Go back and retry.');}); return ()=>{active=false}; },[rentalId,cachedRental]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const busy = useRef(false);
  const reading = useRef(false);
  const initialized = useRef(false);
  const alive = useRef(true);
  const pending = useRef<{ clientId: string; text: string } | undefined>(undefined);
  const merge = useCallback((items: Message[]) => setMessages(current => {
    const byId = new Map(current.map(item => [item.id, item]));
    items.forEach(item => byId.set(item.id, item));
    return [...byId.values()].sort((a, b) => b.sentAt.localeCompare(a.sentAt) || b.id.localeCompare(a.id));
  }), []);
  const load = useCallback(async (before?: string) => {
    if (reading.current) return;
    reading.current = true;
    try {
      const page = await call<Message[]>(rentalId, before ? `?before=${before}` : '');
      if (!alive.current) return;
      merge(page);
      if (before || !initialized.current) setMore(page.length === 50);
      initialized.current = true;
      setError('');
    } catch { if (alive.current) setError('Could not load messages. Check your connection and retry.'); }
    finally { reading.current = false; if (alive.current) setLoading(false); }
  }, [rentalId, merge]);
  useEffect(() => {
    alive.current = true;
    void load();
    // Poll only while this conversation is open and the app is in the foreground.
    const timer = setInterval(() => { if (AppState.currentState === 'active') void load(); }, 5000);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void load(); });
    return () => { alive.current = false; clearInterval(timer); listener.remove(); };
  }, [load]);
  const send = async () => {
    if (busy.current || (!pending.current && !text.trim())) return;
    busy.current = true; setSending(true); setError('');
    pending.current ??= { clientId: Crypto.randomUUID(), text: text.trim() };
    try {
      const saved = await call<Message>(rentalId, '', pending.current);
      if (!alive.current) return;
      merge([saved]); pending.current = undefined; setText('');
    } catch { if (alive.current) setError('Message not confirmed. Tap send to retry safely.'); }
    finally { busy.current = false; if (alive.current) setSending(false); }
  };
  const name = role === 'owner' ? rental?.renterName : rental?.ownerName;
  const photo = role === 'owner' ? rental?.renterPhotoUrl : rental?.ownerPhotoUrl;
  const vehicle = rental ? rentalView(rental).vehicle : undefined;
  return <SafeAreaView style={s.screen}>
    <KeyboardAvoidingView {...backGestureHandlers} style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.header}>
        <Pressable accessibilityLabel="Back to rental" onPress={onBack} style={s.back}><Ionicons name="arrow-back" size={24} color={colors.primaryDark} /></Pressable>
        <BookingProfilePhoto uri={photo} name={name ?? 'Profile'} />
        <View style={s.flex}><Text numberOfLines={1} style={s.name}>{name ?? 'Rental conversation'}</Text><Text style={s.muted}>{role === 'owner' ? 'Renter' : 'Car owner'}</Text></View>
      </View>
      {vehicle && <View style={s.car}><CarCardImage source={vehicle.image} style={{ width: 100, height: 72, marginVertical: 0 }} /><View style={s.flex}><Text numberOfLines={2} style={s.name}>{vehicle.brand} {vehicle.model}{vehicle.modelYear ? ` · ${vehicle.modelYear}` : ''}</Text><Text style={s.muted}>{new Date(rental!.startsAt).toLocaleDateString()} – {new Date(rental!.endsAt).toLocaleDateString()}</Text></View></View>}
      {loading && <View style={{alignItems:'center',padding:16}}><CircleLoader size={24} /></View>}
      {!!error && <Pressable onPress={() => void load()}><Text accessibilityRole="alert" style={s.notice}>{error}</Text></Pressable>}
      <FlatList style={s.flex} inverted data={messages} keyExtractor={item => item.id} contentContainerStyle={s.list}
        ListEmptyComponent={!loading && !error ? <Text style={s.empty}>Arrange pickup and return here.</Text> : undefined}
        ListFooterComponent={more ? <Pressable onPress={() => void load(messages[messages.length - 1]?.id)}><Text style={s.notice}>Load earlier messages</Text></Pressable> : undefined}
        renderItem={({ item }) => <View style={[s.bubble, item.senderId === userId && s.mine]}><Text style={[s.body, item.senderId === userId && s.white]}>{item.text}</Text><Text style={[s.time, item.senderId === userId && s.white]}>{new Date(item.sentAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text></View>} />
      <View style={s.composer}><TextInput accessibilityLabel="Message" placeholder="Write a message" multiline maxLength={4000} editable={!sending && !pending.current} value={text} onChangeText={setText} style={s.input} />
        <Pressable accessibilityRole="button" accessibilityLabel="Send message" disabled={sending || !text.trim() || !rental} onPress={() => void send()} style={[s.send, (sending || !text.trim()) && { opacity: 0.5 }]}><Ionicons name="send" size={21} color={colors.white} /></Pressable></View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white }, flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }, back: { padding: 8 },
  name: { color: colors.primaryDark, fontFamily: fonts.semiBold, fontSize: 15 }, muted: { color: colors.textSecondary, fontSize: 12, marginTop: 4 },
  car: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginHorizontal: 16, backgroundColor: colors.backgroundLight, borderRadius: 18 },
  list: { padding: 16 }, bubble: { alignSelf: 'flex-start', maxWidth: '85%', padding: 12, marginVertical: 5, borderRadius: 16, backgroundColor: colors.backgroundLight },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primaryBrandBlue }, body: { color: colors.primaryDark, fontSize: 15, lineHeight: 22 }, white: { color: colors.white }, time: { fontSize: 10, color: colors.textSecondary, marginTop: 6 },
  notice: { color: colors.primaryBrandBlue, padding: 12, textAlign: 'center' }, empty: { transform: [{ scaleY: -1 }], textAlign: 'center', color: colors.textSecondary, padding: 24 },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16 }, input: { flex: 1, maxHeight: 120, minHeight: 48, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.backgroundLight, color: colors.primaryDark }, send: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primaryBrandBlue, alignItems: 'center', justifyContent: 'center' },
});
