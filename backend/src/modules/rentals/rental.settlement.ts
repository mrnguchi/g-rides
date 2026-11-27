import type { Prisma } from '../../generated/prisma/client';
import { enqueueNotice } from '../notifications/notification.events';

/** Called only inside verified payment settlement, after locking the obligation. */
export async function confirmPaidRental(
  tx: Prisma.TransactionClient,
  rentalId: string,
) {
  const [rental] = await tx.$queryRaw<
    { id: string; owner_id: string; renter_id: string }[]
  >`
    UPDATE rental_requests SET status='confirmed',updated_at=now()
    WHERE id=${rentalId}::uuid AND status='awaiting_payment' RETURNING id,owner_id,renter_id`;
  if (!rental) return;
  for (const workspace of ['owner', 'renter'] as const) {
    await enqueueNotice(tx, {
      recipientId: workspace === 'owner' ? rental.owner_id : rental.renter_id,
      eventKey: `${rental.id}:paid`,
      kind: 'rental.paid',
      rentalId: rental.id,
      workspace,
      title:
        workspace === 'owner'
          ? 'Booking paid and confirmed'
          : 'Payment received',
      body: 'Your rental booking is confirmed. View the handover details.',
    });
  }
}
