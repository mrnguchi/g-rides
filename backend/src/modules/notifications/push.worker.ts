import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Environment } from '../../config/environment';
import { PrismaService } from '../../database/prisma.service';
import { ExpoPushClient, PushTransportError } from './expo-push.client';

type Delivery = {
  id: string;
  notification_id: string;
  device_id: string;
  state: string;
  ticket_id: string | null;
  attempts: number;
  created_at: Date;
};
type Payload = {
  token: string;
  title: string;
  body: string;
  resource_id: string;
  workspace: string;
  enabled: boolean;
  allowed: boolean;
  valid_session: boolean;
  same_user: boolean;
  read_at: Date | null;
  kind: string;
  rental_status: string;
  rental_phase: string | null;
};

@Injectable()
export class PushWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private readonly logger = new Logger(PushWorker.name);
  constructor(
    private readonly db: PrismaService,
    private readonly client: ExpoPushClient,
    private readonly config: ConfigService<Environment, true>,
  ) {}
  onModuleInit() {
    if (process.env.NODE_ENV === 'test' || !this.config.get('PUSH_ENABLED'))
      return;
    this.timer = setInterval(() => void this.tick(), 10000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.db.$transaction(async (tx) => {
        const pending = await tx.$queryRaw<{ notification_id: string }[]>`
          SELECT notification_id FROM notification_outbox WHERE expanded_at IS NULL LIMIT 100 FOR UPDATE SKIP LOCKED`;
        for (const row of pending) {
          await tx.$executeRaw`
            INSERT INTO push_deliveries(notification_id,device_id)
            SELECT n.id,d.id FROM app_notifications n JOIN push_devices d ON d.user_id=n.recipient_id
            WHERE n.id=${row.notification_id}::uuid AND d.enabled AND n.read_at IS NULL AND n.created_at>now()-interval '24 hours'
            ON CONFLICT DO NOTHING`;
          await tx.$executeRaw`UPDATE notification_outbox SET expanded_at=now() WHERE notification_id=${row.notification_id}::uuid`;
        }
      });
      const rows = await this.db.$queryRaw<Delivery[]>`
        UPDATE push_deliveries SET lease_until=now()+interval '2 minutes'
        WHERE id IN (SELECT id FROM push_deliveries WHERE state IN ('queued','ticketed') AND next_attempt_at<=now()
          AND (lease_until IS NULL OR lease_until<now()) ORDER BY next_attempt_at LIMIT 5 FOR UPDATE SKIP LOCKED) RETURNING *`;
      await Promise.all(rows.map((row) => this.deliver(row)));
    } catch {
      this.logger.warn(
        'Notification delivery will retry; saved inbox entries are unaffected.',
      );
    } finally {
      this.running = false;
    }
  }

  private async finish(id: string, state: string, error: string | null = null) {
    await this.db
      .$executeRaw`UPDATE push_deliveries SET state=${state},error_code=${error},lease_until=NULL WHERE id=${id}::uuid`;
  }

  private async deliver(row: Delivery) {
    let token: string | undefined;
    try {
      const [payload] = await this.db.$queryRaw<Payload[]>`
        SELECT d.token,d.enabled,n.title,n.body,n.resource_id,n.workspace,n.read_at,n.kind,r.status AS rental_status,
          (SELECT h.phase FROM rental_handovers h WHERE h.rental_id=r.id) AS rental_phase,
          COALESCE((profile.notifications->>CASE WHEN n.kind='rental.paid' THEN 'payments' ELSE 'bookings' END)::boolean,true) AS allowed,
          d.user_id=n.recipient_id AS same_user,
          (s.revoked_at IS NULL AND s.expires_at>now() AND s.user_id=d.user_id AND u.status='active') AS valid_session
        FROM push_deliveries p JOIN app_notifications n ON n.id=p.notification_id
        JOIN push_devices d ON d.id=p.device_id JOIN auth_sessions s ON s.id=d.session_id
        JOIN users u ON u.id=d.user_id LEFT JOIN user_profiles profile ON profile.user_id=u.id
        JOIN rental_requests r ON r.id=n.resource_id WHERE p.id=${row.id}::uuid`;
      if (
        !payload ||
        !payload.enabled ||
        !payload.valid_session ||
        !payload.same_user
      ) {
        await this.finish(row.id, 'skipped');
        return;
      }
      token = payload.token;
      const requiredState: Record<string, string> = {
        'rental.requested': 'requested',
        'rental.accept': 'awaiting_payment',
        'rental.decline': 'declined',
        'rental.canceled': 'canceled',
        'rental.expired': 'expired',
        'rental.paid': 'confirmed',
        'rental.awaiting_handover': 'confirmed',
        'rental.active': 'confirmed',
        'rental.return_pending': 'confirmed',
        'rental.disputed': 'confirmed',
        'rental.completed': 'confirmed',
      };
      if (
        row.state === 'queued' &&
        (!payload.allowed ||
          payload.read_at ||
          requiredState[payload.kind] !== payload.rental_status ||
          (['rental.awaiting_handover','rental.active','rental.return_pending','rental.disputed','rental.completed'].includes(payload.kind) && payload.kind !== `rental.${payload.rental_phase}`) ||
          Date.now() - +row.created_at > 86400000)
      ) {
        await this.finish(row.id, 'skipped');
        return;
      }
      const result = row.ticket_id
        ? await this.client.receipt(row.ticket_id)
        : await this.client.send(payload.token, payload.title, payload.body, {
            notificationId: row.notification_id,
            rentalId: payload.resource_id,
            workspace: payload.workspace,
          });
      if (!result) throw new PushTransportError(true);
      if (result.status === 'error') {
        const code = result.details?.error ?? 'provider_error';
        if (code === 'DeviceNotRegistered')
          await this.db
            .$executeRaw`UPDATE push_devices SET enabled=false WHERE id=${row.device_id}::uuid AND token=${token}`;
        if (code === 'MessageRateExceeded') throw new PushTransportError(true);
        await this.finish(row.id, 'failed', code.slice(0, 80));
        return;
      }
      if (row.ticket_id) {
        await this.finish(row.id, 'delivered');
        return;
      }
      if (!result.id) throw new PushTransportError(true);
      await this.db.$executeRaw`
        UPDATE push_deliveries SET state='ticketed',ticket_id=${result.id},attempts=0,
          next_attempt_at=now()+interval '15 minutes',lease_until=NULL WHERE id=${row.id}::uuid`;
    } catch (error) {
      if (
        (error instanceof PushTransportError && !error.retryable) ||
        row.attempts >= 7 ||
        Date.now() - +row.created_at > 86400000
      ) {
        await this.finish(row.id, 'failed', 'delivery_unconfirmed');
        return;
      }
      const delay =
        Math.min(1800, 30 * 2 ** row.attempts) + Math.floor(Math.random() * 10);
      await this.db
        .$executeRaw`UPDATE push_deliveries SET attempts=attempts+1,next_attempt_at=now()+${delay}*interval '1 second',lease_until=NULL WHERE id=${row.id}::uuid`;
    }
  }
}
