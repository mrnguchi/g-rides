import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import { CampayClient, GatewayData, PaymentNotStartedError } from './campay.client';
import { confirmPaidRental } from '../rentals/rental.settlement';

type Obligation = {
  rental_request_id: string | null;
  expires_at: Date | null;
  id: string;
  amount: number;
  state: string;
  user_id: string;
};
type Attempt = {
  id: string;
  obligation_id: string;
  idempotency_key: string;
  phone: string;
  method: string;
  state: string;
  provider_reference: string | null;
  ussd_code: string | null;
  error_code: string | null;
  poll_count: number;
  created_at: Date;
};
const unresolved = ['submitting', 'pending', 'unknown', 'review'];
export function pollDelay(count: number) {
  return Math.min(1800, 10 * 2 ** Math.min(count, 8));
}
export function matchesTransaction(
  data: GatewayData,
  attempt: Attempt,
  amount: number,
) {
  return (
    data.external_reference === attempt.id &&
    data.currency === 'XAF' &&
    Number(data.amount) === amount &&
    data.endpoint === 'collect' &&
    typeof data.reference === 'string' &&
    (!attempt.provider_reference ||
      data.reference === attempt.provider_reference) &&
    typeof data.phone_number === 'string' &&
    data.phone_number.replace(/^\+/, '') === attempt.phone &&
    String(data.operator).toUpperCase() === attempt.method
  );
}

@Injectable()
export class PaymentService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private working = false;
  private readonly logger = new Logger(PaymentService.name);
  constructor(
    private readonly db: PrismaService,
    private readonly gateway: CampayClient,
  ) {}

  onModuleInit() {
    if (!this.gateway.ready || process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.tick(), 5000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private publicAttempt(a: Attempt) {
    return {
      id: a.id,
      status: a.state,
      createdAt: a.created_at,
      paymentReference: a.provider_reference,
      ussdCode: a.ussd_code,
      errorCode: a.error_code,
      method: a.method,
      phoneLastFour: a.phone.slice(-4),
      canRetry: a.state === 'failed',
    };
  }

  async get(userId: string, obligationId: string) {
    const obligations = await this.db.$queryRaw<Obligation[]>`
      SELECT * FROM payment_obligations WHERE id=${obligationId}::uuid AND user_id=${userId}::uuid`;
    if (!obligations[0]) throw new NotFoundException('Payment not found.');
    const attempts = await this.db.$queryRaw<Attempt[]>`
      SELECT * FROM payment_attempts WHERE obligation_id=${obligationId}::uuid ORDER BY created_at DESC`;
    return {
      id: obligationId,
      status: obligations[0].state,
      amount: obligations[0].amount,
      currency: 'XAF',
      attempts: attempts.map((a) => this.publicAttempt(a)),
    };
  }

  async initiate(
    userId: string,
    obligationId: string,
    key: string,
    phone: string,
    method: string,
  ) {
    if (!this.gateway.ready)
      throw new ServiceUnavailableException('Payments are not configured.');
    const result = await this.db.$transaction(async (tx) => {
      const [obligation] = await tx.$queryRaw<Obligation[]>`
        SELECT * FROM payment_obligations WHERE id=${obligationId}::uuid AND user_id=${userId}::uuid FOR UPDATE`;
      if (!obligation)
        throw new NotFoundException('Approved rental payment not found.');
      const attempts = await tx.$queryRaw<Attempt[]>`
        SELECT * FROM payment_attempts WHERE obligation_id=${obligationId}::uuid ORDER BY created_at DESC`;
      const existing = attempts.find((a) => a.idempotency_key === key);
      if (existing) {
        if (existing.phone !== phone || existing.method !== method)
          throw new ConflictException(
            'This payment key was already used with different details.',
          );
        return { attempt: existing, created: false, amount: obligation.amount };
      }
      if (obligation.state !== 'due')
        throw new ConflictException('This rental is no longer payable.');
      const active = attempts.find((a) => unresolved.includes(a.state));
      if (active)
        return { attempt: active, created: false, amount: obligation.amount };
      if (obligation.expires_at && +obligation.expires_at <= Date.now()) {
        throw new ConflictException('The payment deadline has passed.');
      }
      const id = randomUUID();
      const [attempt] = await tx.$queryRaw<Attempt[]>`
        INSERT INTO payment_attempts (id,obligation_id,idempotency_key,phone,method,next_poll_at)
        VALUES (${id}::uuid,${obligationId}::uuid,${key}::uuid,${phone},${method},now()+interval '2 minutes')
        RETURNING *`;
      if (!attempt)
        throw new ServiceUnavailableException('Payment could not be recorded.');
      return { attempt, created: true, amount: obligation.amount };
    });
    if (result.created) {
      try {
        const response = await this.gateway.collect(
          result.attempt.id,
          result.amount,
          phone,
        );
        if (
          typeof response.reference !== 'string' ||
          !/^[a-f0-9-]{36}$/i.test(response.reference)
        )
          throw new Error();
        await this.db.$executeRaw`
          UPDATE payment_attempts SET provider_reference=${response.reference},
          ussd_code=${typeof response.ussd_code === 'string' ? response.ussd_code.slice(0, 100) : null},
          state='pending', next_poll_at=now()+interval '10 seconds', updated_at=now()
          WHERE id=${result.attempt.id}::uuid AND state IN ('submitting','unknown')`;
      } catch (error) {
        if (error instanceof PaymentNotStartedError) {
          await this.db.$executeRaw`
            UPDATE payment_attempts SET state='failed',error_code=${['provider_rejected','test_number_required'].includes(error.message) ? error.message : 'provider_authentication_failed'},
            next_poll_at=NULL,updated_at=now() WHERE id=${result.attempt.id}::uuid AND state='submitting'`;
          return this.get(userId, obligationId);
        }
        // A request may have reached the wallet. Never create another attempt
        // or automatically replay collect after losing its response.
        await this.db.$executeRaw`
          UPDATE payment_attempts SET state='unknown', error_code='outcome_unknown',
          updated_at=now() WHERE id=${result.attempt.id}::uuid AND state='submitting'`;
      }
    }
    return this.get(userId, obligationId);
  }

  async callback(data: GatewayData) {
    if (!data || typeof data !== 'object' || Array.isArray(data))
      throw new ConflictException('Invalid payment callback.');
    this.gateway.verifyCallback(data.signature);
    if (
      typeof data.reference !== 'string' ||
      !/^[a-f0-9-]{36}$/i.test(data.reference)
    ) {
      throw new ConflictException('Invalid payment reference.');
    }
    // Never settle based on the callback body, even with a valid JWT.
    const verified = await this.gateway.status(data.reference);
    if (
      typeof verified.external_reference !== 'string' ||
      !/^[a-f0-9-]{36}$/i.test(verified.external_reference)
    )
      return { received: true };
    await this.reconcile(verified.external_reference, verified, 'callback');
    return { received: true };
  }

  async reconcile(id: string, data: GatewayData, source: 'poll' | 'callback') {
    const [lookup] = await this.db.$queryRaw<
      Attempt[]
    >`SELECT * FROM payment_attempts WHERE id=${id}::uuid`;
    if (!lookup) return;
    await this.db.$transaction(async (tx) => {
      // Same lock order as initiation: obligation first, then attempt.
      const [obligation] = await tx.$queryRaw<Obligation[]>`
        SELECT * FROM payment_obligations WHERE id=${lookup.obligation_id}::uuid FOR UPDATE`;
      const [a] = await tx.$queryRaw<
        Attempt[]
      >`SELECT * FROM payment_attempts WHERE id=${id}::uuid FOR UPDATE`;
      if (!a || !obligation) return;
      if (!matchesTransaction(data, a, obligation.amount)) {
        // Untrusted/mismatched data must neither settle nor unlock a charge.
        this.logger.warn(
          'Payment verification mismatch; reconciliation required.',
        );
        return;
      }
      if (!['PENDING', 'SUCCESSFUL', 'FAILED'].includes(String(data.status)))
        return;
      await tx.$executeRaw`
        INSERT INTO payment_events(attempt_id,provider_status,source)
        VALUES (${id}::uuid,${String(data.status)},${source}) ON CONFLICT DO NOTHING`;
      if (a.state === 'successful') return; // Success cannot be downgraded.
      if (data.status === 'PENDING') return;
      const success = data.status === 'SUCCESSFUL';
      const issue =
        success && obligation.state !== 'due'
          ? 'settlement_review'
          : success
            ? null
            : 'provider_declined';
      await tx.$executeRaw`
        UPDATE payment_attempts SET state=${success ? 'successful' : 'failed'},
        provider_reference=${String(data.reference)}, error_code=${issue},
        next_poll_at=NULL, lease_until=NULL, updated_at=now() WHERE id=${id}::uuid`;
      if (success) {
        await tx.$executeRaw`
          UPDATE payment_obligations SET state='paid',paid_at=COALESCE(paid_at,now())
          WHERE id=${obligation.id}::uuid AND state='due'`;
        if (obligation.state === 'due' && obligation.rental_request_id) {
          await confirmPaidRental(tx, obligation.rental_request_id);
        }
        // A contradictory late success must not hide another in-flight payment.
        await tx.$executeRaw`
          UPDATE payment_attempts SET error_code='settlement_review'
          WHERE obligation_id=${obligation.id}::uuid AND id<>${id}::uuid
          AND state IN ('submitting','pending','unknown','review','successful')`;
      }
    });
  }

  async tick() {
    if (this.working) return;
    this.working = true;
    try {
      // Durable leases prevent multiple API instances polling the same row.
      const rows = await this.db.$queryRaw<Attempt[]>`
        UPDATE payment_attempts SET lease_until=now()+interval '2 minutes'
        WHERE id IN (SELECT id FROM payment_attempts
          WHERE next_poll_at<=now() AND (lease_until IS NULL OR lease_until<now())
          ORDER BY next_poll_at LIMIT 5 FOR UPDATE SKIP LOCKED)
        RETURNING *`;
      await Promise.all(
        rows.map(async (a) => {
          if (!a.provider_reference) {
            await this.db.$executeRaw`
            UPDATE payment_attempts SET state='review',error_code='outcome_unknown',
            next_poll_at=NULL,lease_until=NULL,updated_at=now()
            WHERE id=${a.id}::uuid AND provider_reference IS NULL AND state IN ('submitting','unknown')`;
            return; // Callback can recover the reference; never send another charge.
          }
          try {
            await this.reconcile(
              a.id,
              await this.gateway.status(a.provider_reference),
              'poll',
            );
          } catch {
            /* retain unresolved status; retry status lookup, never collect */
          }
          const seconds =
            pollDelay(a.poll_count) + Math.floor(Math.random() * 5);
          await this.db.$executeRaw`
          UPDATE payment_attempts SET poll_count=poll_count+1,
          next_poll_at=now()+${seconds}*interval '1 second',lease_until=NULL,
          error_code=CASE WHEN created_at<now()-interval '24 hours' THEN 'reconciliation_required' ELSE error_code END
          WHERE id=${a.id}::uuid AND state IN ('pending','unknown','review')`;
        }),
      );
    } catch {
      this.logger.warn(
        'Payment status worker will retry after a database or provider interruption.',
      );
    } finally {
      this.working = false;
    }
  }
}
