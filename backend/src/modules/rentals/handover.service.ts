import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { enqueueNotice } from '../notifications/notification.events';
import { RentalService } from './rental.service';
import { RentalRow } from './rental.types';
import { Handover, HandoverAction, transitionHandover } from './handover.state';

@Injectable()
export class HandoverService {
  constructor(private readonly db: PrismaService, private readonly rentals: RentalService) {}

  async confirm(userId: string, id: string, action: HandoverAction, problem?: string) {
    await this.db.$transaction(async tx => {
      // Serialize physical handovers with reservation acceptance using the listing lock first.
      await tx.$queryRaw`SELECT l.id FROM rental_listings l JOIN rental_requests r ON r.listing_id=l.id
        WHERE r.id=${id}::uuid AND (r.owner_id=${userId}::uuid OR r.renter_id=${userId}::uuid) FOR UPDATE OF l`;
      const [rental] = await tx.$queryRaw<RentalRow[]>`SELECT * FROM rental_requests WHERE id=${id}::uuid AND (owner_id=${userId}::uuid OR renter_id=${userId}::uuid) FOR UPDATE`;
      if (!rental) throw new NotFoundException('Rental not found.');
      const [payment] = await tx.$queryRaw<{ state: string }[]>`SELECT state FROM payment_obligations WHERE rental_request_id=${id}::uuid`;
      if (rental.status !== 'confirmed' || payment?.state !== 'paid') throw new ConflictException('Payment must be confirmed before handover.');
      const [saved] = await tx.$queryRaw<Handover[]>`SELECT * FROM rental_handovers WHERE rental_id=${id}::uuid`;
      const current: Handover = saved ?? { phase: 'awaiting_handover' };
      const role = rental.owner_id === userId ? 'owner' : 'renter';
      const now = new Date();
      if (action === 'handover' && !current[`${role}_handover_at`] && now < rental.starts_at) throw new ConflictException('Handover opens at the booked pickup time.');
      if (action === 'handover' && current.phase === 'awaiting_handover') {
        const [occupied] = await tx.$queryRaw<{ id: string }[]>`SELECT r.id FROM rental_requests r JOIN rental_handovers h ON h.rental_id=r.id
          WHERE r.listing_id=${rental.listing_id}::uuid AND r.id<>${id}::uuid AND h.phase IN ('active','return_pending','disputed') LIMIT 1`;
        if (occupied) throw new ConflictException('The previous rental must be returned before this handover.');
      }
      const next = transitionHandover(current, role, action, now.toISOString(), problem);
      if (next === current) return; // A retry must not change timestamps, receipts or notifications.
      if (next.phase === 'completed') {
        next.receipt = {
          reference: `GR-${id}`, issuedAt: next.completed_at, vehicle: rental.listing_snapshot,
          bookedPickup: rental.starts_at, bookedReturn: rental.ends_at, startedAt: next.started_at,
          renterReturnedAt: next.renter_return_at, ownerAcceptedAt: next.owner_return_at,
          currency: 'XAF', rentalAmount: rental.rental_amount, chauffeurAmount: rental.chauffeur_amount,
          deliveryAmount: rental.delivery_amount, deposit: rental.deposit, totalPaid: rental.total,
          paymentStatus: 'paid', depositStatus: rental.deposit > 0 ? 'Refund not confirmed' : 'No deposit',
        };
      }
      await tx.$executeRaw`INSERT INTO rental_handovers(rental_id,phase,owner_handover_at,renter_handover_at,started_at,owner_return_at,renter_return_at,completed_at,problem,reported_at,receipt)
        VALUES(${id}::uuid,${next.phase},${next.owner_handover_at ?? null}::timestamptz,${next.renter_handover_at ?? null}::timestamptz,${next.started_at ?? null}::timestamptz,${next.owner_return_at ?? null}::timestamptz,${next.renter_return_at ?? null}::timestamptz,${next.completed_at ?? null}::timestamptz,${next.problem ?? null},${next.reported_at ?? null}::timestamptz,${next.receipt ? JSON.stringify(next.receipt) : null}::jsonb)
        ON CONFLICT(rental_id) DO UPDATE SET phase=EXCLUDED.phase,owner_handover_at=EXCLUDED.owner_handover_at,renter_handover_at=EXCLUDED.renter_handover_at,started_at=EXCLUDED.started_at,owner_return_at=EXCLUDED.owner_return_at,renter_return_at=EXCLUDED.renter_return_at,completed_at=EXCLUDED.completed_at,problem=EXCLUDED.problem,reported_at=EXCLUDED.reported_at,receipt=EXCLUDED.receipt`;
      if (next.phase === 'completed') await tx.$executeRaw`UPDATE rental_requests SET reservation_released=true,updated_at=now() WHERE id=${id}::uuid`;
      const milestone = next.phase === 'active' || next.phase === 'completed';
      const title = next.phase === 'completed' ? 'Rental completed' : next.phase === 'active' ? 'Rental started' : next.phase === 'disputed' ? 'Return problem reported' : action === 'handover' ? 'Confirm the handover' : 'Confirm the return';
      const body = next.phase === 'completed' ? 'Both parties confirmed the return. Your final receipt is ready.' : next.phase === 'active' ? 'Both parties confirmed handover. Your rental is now active.' : next.phase === 'disputed' ? 'The owner reported a problem. Open the rental to review it and contact support.' : 'The other party has confirmed. Open the rental to add your confirmation.';
      for (const workspace of milestone ? ['owner', 'renter'] as const : [role === 'owner' ? 'renter' : 'owner'] as const) {
        await enqueueNotice(tx, { recipientId: workspace === 'owner' ? rental.owner_id : rental.renter_id, rentalId: id, workspace,
          eventKey: `${id}:${action}:${role}`, kind: `rental.${next.phase}`, title, body });
      }
    });
    return this.rentals.get(userId, id);
  }
}
