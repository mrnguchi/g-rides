import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { authenticatedRequest } from '../services/auth';
import { getRental, rentalView, type Rental } from '../services/rentals';
import type { ChatConversation } from '../types/chat';

type Preview = { rentalId: string; id: string; senderId: string; text: string; sentAt: string };
type Conversation = ChatConversation & { workspace: 'owner' | 'renter' };

export function useRentalConversations(userId: string | undefined, records: Rental[]) {
  const [state, setState] = useState<{ userId?: string; items: Conversation[] }>({ items: [] });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const recordsRef = useRef(records);
  recordsRef.current = records;
  const generation = useRef(0);
  const inFlight = useRef<Promise<void> | undefined>(undefined);
  const lastSuccess = useRef(0);
  const refresh = useCallback((force = true) => {
    if (!userId) return Promise.resolve();
    if (inFlight.current) return inFlight.current;
    if (!force && Date.now() - lastSuccess.current < 60000) return Promise.resolve();
    const current = generation.current;
    setLoading(true);
    const task = (async () => {
      try {
        const previews: Preview[] = [];
        for (let offset=0;;offset+=50) {
          const page = await authenticatedRequest<Preview[]>(`conversations?offset=${offset}`, undefined, {resource:'rentals'});
          if(current !== generation.current) return;
          previews.push(...page);
          if(page.length < 50) break;
        }
        const items: Conversation[] = [];
        // Usually already present in the account cache; older conversations can fetch their booking.
        for (const preview of previews) {
          const rental = recordsRef.current.find(r => r.id === preview.rentalId) ?? await getRental(preview.rentalId);
          if (current !== generation.current) return;
          const owner = rental.ownerId === userId;
          if (!owner && rental.renterId !== userId) continue;
          const photo = owner ? rental.renterPhotoUrl : rental.ownerPhotoUrl;
          items.push({
            id: rental.id, workspace: owner ? 'owner' : 'renter',
            bookingLabel: 'Rental booking', vehicle: rentalView(rental).vehicle,
            participant: { id: owner ? rental.renterId : rental.ownerId, name: owner ? rental.renterName : rental.ownerName,
              avatar: { uri: photo || '' }, photoUrl: photo, isOnline: false, role: owner ? 'Renter' : 'Car owner' },
            // Read receipts are not provided by the messaging API; never simulate them.
            unreadCount: 0,
            messages: [{ id: preview.id, sender: preview.senderId === userId ? 'me' : 'other', text: preview.text, sentAt: preview.sentAt }],
          });
        }
        if (current === generation.current) { setState({userId,items}); setError(''); lastSuccess.current = Date.now(); }
      } catch {
        if (current === generation.current) setError('Could not load conversations. Pull down to retry.');
      } finally {
        if (current === generation.current) { setLoading(false); inFlight.current = undefined; }
      }
    })();
    inFlight.current = task;
    return task;
  }, [userId]);
  useEffect(() => {
    generation.current++;
    inFlight.current = undefined;
    lastSuccess.current = 0;
    setState({userId,items:[]}); setError(''); setLoading(false);
    void refresh();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh(false); }, 60000);
    const listener = AppState.addEventListener('change', value => { if (value === 'active') void refresh(false); });
    return () => { generation.current++; clearInterval(timer); listener.remove(); };
  }, [userId,refresh]);
  return { conversations: state.userId === userId ? state.items : [], error, loading, refresh };
}
