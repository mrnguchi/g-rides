import type { Prisma } from '../../generated/prisma/client';

export type RentalNotice = {
  recipientId: string;
  eventKey: string;
  kind: string;
  rentalId: string;
  workspace: 'owner' | 'renter';
  title: string;
  body: string;
};

/** Keep the inbox entry and delivery intent in the same business transaction. */
export async function enqueueNotice(
  tx: Prisma.TransactionClient,
  notice: RentalNotice,
) {
  await tx.$executeRaw`
    WITH inserted AS (
      INSERT INTO app_notifications(recipient_id,event_key,kind,resource_id,workspace,title,body)
      VALUES (${notice.recipientId}::uuid,${notice.eventKey},${notice.kind},${notice.rentalId}::uuid,
        ${notice.workspace},${notice.title},${notice.body})
      ON CONFLICT (recipient_id,event_key) DO NOTHING RETURNING id
    ) INSERT INTO notification_outbox(notification_id) SELECT id FROM inserted`;
}
