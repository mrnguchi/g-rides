import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { enqueueNotice } from '../notifications/notification.events';
import type { RentalRow } from './rental.types';

@Injectable()
export class RentalExpiryWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private readonly logger = new Logger(RentalExpiryWorker.name);
  constructor(private readonly db: PrismaService) {}
  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.tick(), 30000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      const rows = await this.db.$queryRaw<{ id: string }[]>`
        SELECT r.id FROM rental_requests r WHERE
          (r.status='requested' AND r.response_deadline<=now()) OR
          (r.status='awaiting_payment' AND r.payment_deadline<=now()
            AND NOT EXISTS(SELECT 1 FROM payment_obligations p JOIN payment_attempts a ON a.obligation_id=p.id
              WHERE p.rental_request_id=r.id AND a.state IN ('submitting','pending','unknown','review','successful')))
        ORDER BY r.created_at LIMIT 100`;
      for (const row of rows) await this.expire(row.id);
    } catch {
      this.logger.warn('Rental expiry processing will retry.');
    } finally {
      this.running = false;
    }
  }

  async expire(id: string) {
    await this.db.$transaction(async (tx) => {
      // Match payment settlement's lock order. Never lock booking then obligation.
      const [payment] = await tx.$queryRaw<{ id: string; state: string }[]>`
        SELECT id,state FROM payment_obligations WHERE rental_request_id=${id}::uuid FOR UPDATE`;
      const [rental] = await tx.$queryRaw<
        RentalRow[]
      >`SELECT * FROM rental_requests WHERE id=${id}::uuid FOR UPDATE`;
      if (!rental) return;
      if (rental.status === 'requested') {
        if (+rental.response_deadline > Date.now()) return;
      } else if (rental.status === 'awaiting_payment') {
        // Acceptance may have committed after the first lookup. Let the next tick retry.
        if (
          !payment ||
          payment.state !== 'due' ||
          !rental.payment_deadline ||
          +rental.payment_deadline > Date.now()
        )
          return;
        const [unresolved] = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM payment_attempts WHERE obligation_id=${payment.id}::uuid
          AND state IN ('submitting','pending','unknown','review','successful') LIMIT 1`;
        if (unresolved) return;
        await tx.$executeRaw`UPDATE payment_obligations SET state='void' WHERE id=${payment.id}::uuid`;
      } else return;
      await tx.$executeRaw`UPDATE rental_requests SET status='expired',updated_at=now() WHERE id=${id}::uuid`;
      for (const workspace of ['owner', 'renter'] as const) {
        await enqueueNotice(tx, {
          recipientId:
            workspace === 'owner' ? rental.owner_id : rental.renter_id,
          eventKey: `${id}:expired`,
          kind: 'rental.expired',
          rentalId: id,
          workspace,
          title:
            rental.status === 'requested'
              ? 'Request expired'
              : 'Booking expired',
          body:
            rental.status === 'requested'
              ? 'The request expired before an owner response.'
              : 'The payment deadline passed without a completed payment.',
        });
      }
    });
  }
}
