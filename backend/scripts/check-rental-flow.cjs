// Real database and HTTP validation; gateway and push transport are fakes.
// All records belong to randomly generated fixtures and are removed in finally.
require('dotenv').config({ quiet: true });
process.env.NODE_ENV = 'test';
require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Test } = require('@nestjs/testing');
const http = require('supertest');
const { AppModule } = require('../dist/app.module');
const { configureApp } = require('../dist/configure-app');
const { AuthGuard } = require('../dist/modules/auth/guards/auth.guard');
const { CampayClient } = require('../dist/modules/payments/campay.client');
const { PaymentService } = require('../dist/modules/payments/payment.service');
const { PrismaService } = require('../dist/database/prisma.service');
const {
  RentalExpiryWorker,
} = require('../dist/modules/rentals/rental-expiry.worker');
const {
  ExpoPushClient,
} = require('../dist/modules/notifications/expo-push.client');
const { PushWorker } = require('../dist/modules/notifications/push.worker');

async function main() {
  const ids = Array.from({ length: 5 }, () => randomUUID());
  const [owner, otherOwner, renter, otherRenter, stranger] = ids;
  const sessions = new Map(ids.map((id) => [id, randomUUID()]));
  const gateway = {
    ready: true,
    collect: async () => {
      throw new Error('No charge allowed in this check');
    },
    status: async () => {},
    verifyCallback: () => {},
  };
  let sends = 0;
  const push = {
    send: async () => {
      sends++;
      return { status: 'ok', id: randomUUID() };
    },
    receipt: async () => ({ status: 'ok' }),
  };
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideGuard(AuthGuard)
    .useValue({
      canActivate(context) {
        const req = context.switchToHttp().getRequest();
        const user = req.headers['x-fixture-user'];
        if (!ids.includes(user)) return false;
        req.principal = { userId: user, sessionId: sessions.get(user) };
        return true;
      },
    })
    .overrideProvider(CampayClient)
    .useValue(gateway)
    .overrideProvider(ExpoPushClient)
    .useValue(push)
    .compile();
  const app = module.createNestApplication();
  configureApp(app);
  await app.init();
  const db = app.get(PrismaService),
    expiry = app.get(RentalExpiryWorker),
    payments = app.get(PaymentService);
  const api = (user, method, path, body) => {
    const request = http(app.getHttpServer())
      [method]('/api/v1/' + path)
      .set('x-fixture-user', user);
    return body === undefined ? request : request.send(body);
  };
  const ok = async (request, status = 201) => {
    const result = await request;
    assert.equal(result.status, status, JSON.stringify(result.body));
    return result.body;
  };
  const listingBody = {
    catalogModelId: 'toyota--yaris',
    modelYear: 2013,
    title: 'Fixture Toyota',
    dailyRate: 10000,
    deposit: 2000,
    deliveryFee: 1500,
    chauffeurDailyFee: 3000,
    address: 'Fixture pickup',
    latitude: 4.02,
    longitude: 9.69,
    status: 'published',
    specs: { seats: 5, airConditioning: true },
  };
  const start = new Date(Date.now() + 5 * 86400000),
    end = new Date(+start + 2 * 86400000);
  const requestBody = (listingId, extra = {}) => ({
    listingId,
    idempotencyKey: randomUUID(),
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    drivingOption: 'chauffeur',
    fulfillment: 'pickup',
    ...extra,
  });
  try {
    // Verify timestamp round-trips even when PostgreSQL's server timezone is not UTC.
    const [clock] = await db.$queryRaw`SELECT now() AS instant`;
    assert(Math.abs(+clock.instant - Date.now()) < 5000);
    for (const [index, id] of ids.entries()) {
      await db.$executeRaw`INSERT INTO users(id,full_name,email,phone,email_verified_at,status)
        VALUES (${id}::uuid,'Rental fixture',${id + '@example.invalid'},${'+2376' + String(Date.now() + index).slice(-8)},now(),'active')`;
      await db.$executeRaw`INSERT INTO auth_sessions(id,user_id,expires_at) VALUES (${sessions.get(id)}::uuid,${id}::uuid,now()+interval '1 day')`;
    }
    for (const id of [owner, otherOwner])
      await db.$executeRaw`INSERT INTO user_roles(user_id,role,status,granted_at) VALUES (${id}::uuid,'owner','active',now())`;
    await ok(api(renter, 'post', 'rentals/owner/listings', listingBody), 403);
    await ok(
      api(owner, 'post', 'rentals/owner/listings', {
        ...listingBody,
        specs: { madeUp: true },
      }),
      400,
    );
    const listing = await ok(
      api(owner, 'post', 'rentals/owner/listings', listingBody),
    );
    await ok(
      api(
        otherOwner,
        'put',
        'rentals/owner/listings/' + listing.id,
        listingBody,
      ),
      404,
    );
    await ok(
      api(owner, 'post', 'rentals/requests', requestBody(listing.id)),
      409,
    );
    await ok(
      api(
        renter,
        'post',
        'rentals/requests',
        requestBody(listing.id, { total: 1 }),
      ),
      400,
    );
    await ok(
      api(
        renter,
        'post',
        'rentals/requests',
        requestBody(listing.id, { drivingOption: 'selfDrive' }),
      ),
      403,
    );
    const input = requestBody(listing.id, {
      fulfillment: 'delivery',
      handover: {
        address: 'Customer delivery',
        latitude: 4.03,
        longitude: 9.7,
      },
    });
    const duplicates = await Promise.all(
      Array.from({ length: 6 }, () =>
        ok(api(renter, 'post', 'rentals/requests', input)),
      ),
    );
    const booking = duplicates[0];
    assert(duplicates.every((b) => b.id === booking.id));
    assert.equal(booking.pricing.total, 29500);
    assert.equal(booking.handover.address, 'Customer delivery');
    await ok(
      api(renter, 'post', 'rentals/requests', { ...input, message: 'changed' }),
      409,
    );
    await ok(
      api(renter, 'post', 'rentals/requests', {
        ...input,
        idempotencyKey: randomUUID(),
      }),
      409,
    );
    await ok(api(stranger, 'get', 'rentals/requests/' + booking.id), 404);
    await ok(
      api(otherOwner, 'post', `rentals/requests/${booking.id}/decision`, {
        decision: 'accept',
      }),
      404,
    );
    const competing = await ok(
      api(otherRenter, 'post', 'rentals/requests', requestBody(listing.id)),
    );
    // Price changes do not change an already submitted quote.
    await ok(
      api(owner, 'put', 'rentals/owner/listings/' + listing.id, {
        ...listingBody,
        dailyRate: 20000,
      }),
      200,
    );
    const decisions = await Promise.all(
      [booking, competing].map((b) =>
        api(owner, 'post', `rentals/requests/${b.id}/decision`, {
          decision: 'accept',
        }),
      ),
    );
    assert.deepEqual(decisions.map((r) => r.status).sort(), [201, 409]);
    const accepted = decisions.find((r) => r.status === 201).body;
    assert.equal(accepted.status, 'awaiting_payment');
    assert(accepted.paymentId);
    assert.equal(accepted.pricing.dailyRate, 10000);
    await ok(
      api(owner, 'post', `rentals/requests/${accepted.id}/decision`, {
        decision: 'accept',
      }),
    );
    const [obligations] =
      await db.$queryRaw`SELECT count(*)::int AS n FROM payment_obligations WHERE rental_request_id=${accepted.id}::uuid`;
    assert.equal(obligations.n, 1);
    const rejected = accepted.id === booking.id ? competing : booking;
    await ok(
      api(owner, 'post', `rentals/requests/${rejected.id}/decision`, {
        decision: 'decline',
      }),
    );
    await ok(
      api(owner, 'post', `rentals/requests/${rejected.id}/decision`, {
        decision: 'decline',
      }),
    );
    console.log(
      'PASS: ownership, DTO validation, licence check, duplicate submissions, snapshot pricing and competing acceptances',
    );

    // Unknown wallet outcomes retain the reservation even beyond its deadline.
    const attempt = randomUUID(),
      provider = randomUUID();
    await db.$executeRaw`INSERT INTO payment_attempts(id,obligation_id,idempotency_key,phone,method,state,provider_reference)
      VALUES (${attempt}::uuid,${accepted.paymentId}::uuid,${randomUUID()}::uuid,'237677777770','MTN','unknown',${provider})`;
    await db.$executeRaw`UPDATE rental_requests SET payment_deadline=now()-interval '1 minute' WHERE id=${accepted.id}::uuid`;
    await expiry.expire(accepted.id);
    assert.equal(
      (await ok(api(owner, 'get', 'rentals/requests/' + accepted.id), 200))
        .status,
      'awaiting_payment',
    );
    const verified = {
      reference: provider,
      external_reference: attempt,
      currency: 'XAF',
      amount: accepted.pricing.total,
      endpoint: 'collect',
      phone_number: '237677777770',
      operator: 'MTN',
      status: 'SUCCESSFUL',
    };
    await Promise.all([
      payments.reconcile(attempt, verified, 'poll'),
      payments.reconcile(attempt, verified, 'callback'),
    ]);
    assert.equal(
      (await ok(api(owner, 'get', 'rentals/requests/' + accepted.id), 200))
        .status,
      'confirmed',
    );
    const [paidNotices] =
      await db.$queryRaw`SELECT count(*)::int AS n FROM app_notifications WHERE resource_id=${accepted.id}::uuid AND kind='rental.paid'`;
    assert.equal(paidNotices.n, 2);
    console.log(
      'PASS: payment settlement confirms rental once and unresolved payments retain reservation',
    );

    const another = await ok(
      api(owner, 'post', 'rentals/owner/listings', listingBody),
    );
    const expiring = await ok(
      api(renter, 'post', 'rentals/requests', requestBody(another.id)),
    );
    await db.$executeRaw`UPDATE rental_requests SET response_deadline=now()-interval '1 minute' WHERE id=${expiring.id}::uuid`;
    await Promise.all([expiry.expire(expiring.id), expiry.expire(expiring.id)]);
    assert.equal(
      (await ok(api(renter, 'get', 'rentals/requests/' + expiring.id), 200))
        .status,
      'expired',
    );
    const unpaid = await ok(
      api(renter, 'post', 'rentals/requests', requestBody(another.id)),
    );
    const awaiting = await ok(
      api(owner, 'post', `rentals/requests/${unpaid.id}/decision`, {
        decision: 'accept',
      }),
    );
    await db.$executeRaw`UPDATE payment_obligations SET expires_at=now()-interval '1 minute' WHERE id=${awaiting.paymentId}::uuid`;
    await ok(
      api(renter, 'post', `payments/${awaiting.paymentId}/attempts`, {
        idempotencyKey: randomUUID(),
        phone: '237677777770',
        method: 'MTN',
      }),
      409,
    );
    await db.$executeRaw`UPDATE rental_requests SET payment_deadline=now()-interval '1 minute' WHERE id=${unpaid.id}::uuid`;
    await expiry.expire(unpaid.id);
    assert.equal(
      (await ok(api(renter, 'get', 'rentals/requests/' + unpaid.id), 200))
        .paymentState,
      'void',
    );
    const canceled = await ok(
      api(renter, 'post', 'rentals/requests', requestBody(another.id)),
    );
    await ok(api(renter, 'post', `rentals/requests/${canceled.id}/cancel`));
    await ok(api(renter, 'post', `rentals/requests/${canceled.id}/cancel`));
    console.log(
      'PASS: expiry deadlines, blocked late charges, payment voiding and cancellation',
    );

    // Exercise real inbox/outbox with fake Expo transport and session-bound devices.
    const device = await ok(
      api(owner, 'post', 'notifications/devices', {
        token: `ExpoPushToken[fixture_${randomUUID().replaceAll('-', '')}]`,
        enabled: true,
      }),
    );
    for (let batch = 0; batch < 5; batch++) await app.get(PushWorker).tick();
    assert(sends > 0);
    const sent = sends;
    await app.get(PushWorker).tick();
    assert.equal(sends, sent);
    await db.$executeRaw`UPDATE push_deliveries SET next_attempt_at=now() WHERE state='ticketed'
      AND device_id=${device.id}::uuid`;
    await app.get(PushWorker).tick();
    const [receipts] =
      await db.$queryRaw`SELECT count(*)::int AS n FROM push_deliveries WHERE device_id=${device.id}::uuid AND state='delivered'`;
    assert.equal(receipts.n, sent);
    const notifications = await ok(api(owner, 'get', 'notifications'), 200);
    assert(notifications.unread > 0);
    await ok(
      api(owner, 'post', `notifications/${notifications.items[0].id}/read`),
    );
    assert.equal(
      (await ok(api(owner, 'get', 'notifications'), 200)).unread,
      notifications.unread - 1,
    );
    await ok(api(owner, 'delete', 'notifications/devices/' + device.id), 200);
    console.log(
      'PASS: persistent inbox, unread counts, device registration and deduplicated outbox delivery',
    );
  } finally {
    // Scope every delete to this run's fixture users; never reset shared tables.
    for (const id of ids) {
      await db.$executeRaw`DELETE FROM push_deliveries WHERE notification_id IN (SELECT id FROM app_notifications WHERE recipient_id=${id}::uuid)`;
      await db.$executeRaw`DELETE FROM notification_outbox WHERE notification_id IN (SELECT id FROM app_notifications WHERE recipient_id=${id}::uuid)`;
      await db.$executeRaw`DELETE FROM app_notifications WHERE recipient_id=${id}::uuid`;
      await db.$executeRaw`DELETE FROM push_devices WHERE user_id=${id}::uuid`;
    }
    for (const id of ids) {
      await db.$executeRaw`DELETE FROM payment_events WHERE attempt_id IN (SELECT a.id FROM payment_attempts a JOIN payment_obligations p ON p.id=a.obligation_id WHERE p.user_id=${id}::uuid)`;
      await db.$executeRaw`DELETE FROM payment_attempts WHERE obligation_id IN (SELECT id FROM payment_obligations WHERE user_id=${id}::uuid)`;
      await db.$executeRaw`DELETE FROM payment_obligations WHERE user_id=${id}::uuid`;
      await db.$executeRaw`DELETE FROM rental_requests WHERE renter_id=${id}::uuid`;
    }
    for (const id of ids) {
      await db.$executeRaw`DELETE FROM rental_listings WHERE owner_id=${id}::uuid`;
      await db.$executeRaw`DELETE FROM auth_sessions WHERE user_id=${id}::uuid`;
      await db.$executeRaw`DELETE FROM user_roles WHERE user_id=${id}::uuid`;
      await db.$executeRaw`DELETE FROM users WHERE id=${id}::uuid`;
    }
    await app.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
