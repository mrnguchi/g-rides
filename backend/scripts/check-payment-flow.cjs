// Real PostgreSQL locks/constraints with a fake gateway: NO external payments.
require('dotenv').config({ quiet: true });
require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { ConfigService } = require('@nestjs/config');
const { JwtService } = require('@nestjs/jwt');
const { PrismaService } = require('../dist/database/prisma.service');
const {
  PaymentService,
  pollDelay,
} = require('../dist/modules/payments/payment.service');
const { CampayClient } = require('../dist/modules/payments/campay.client');

async function main() {
  const db = new PrismaService(
    new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }),
  );
  await db.$connect();
  const [existing] =
    await db.$queryRaw`SELECT count(*)::int AS n FROM payment_attempts`;
  if (existing.n !== 0) {
    await db.$disconnect();
    throw new Error(
      'Run this fixture check against a development database without payment attempts.',
    );
  }
  const userId = randomUUID();
  const obligations = [];
  const secret = 'test-webhook-secret-'.repeat(4);
  const callbackClient = new CampayClient(
    new ConfigService({ CAMPAY_WEBHOOK_KEY: secret }),
  );
  const records = new Map();
  let calls = 0,
    lookups = 0,
    loseResponse = false;
  const gateway = {
    ready: true,
    verifyCallback: (signature) => callbackClient.verifyCallback(signature),
    collect: async (id, amount, phone) => {
      calls++;
      const reference = randomUUID();
      records.set(reference, {
        reference,
        external_reference: id,
        amount,
        phone_number: phone,
        currency: 'XAF',
        operator: 'MTN',
        endpoint: 'collect',
        status: 'PENDING',
      });
      if (loseResponse) throw new Error('simulated response loss');
      return { reference, ussd_code: '*126#' };
    },
    status: async (ref) => {
      lookups++;
      return records.get(ref);
    },
  };
  const service = new PaymentService(db, gateway);
  const worker2 = new PaymentService(db, gateway);
  async function obligation() {
    const id = randomUUID();
    await db.$executeRaw`INSERT INTO payment_obligations(id,booking_reference,user_id,amount)
      VALUES (${id}::uuid,${'test-' + id},${userId}::uuid,100)`;
    obligations.push(id);
    return id;
  }
  const signature = new JwtService().sign(
    { source: 'CamPay' },
    { secret, algorithm: 'HS256' },
  );
  try {
    await db.$executeRaw`INSERT INTO users(id,full_name,email,phone,email_verified_at,status)
      VALUES (${userId}::uuid,'Payment integration fixture',${userId + '@example.invalid'},${'+2376' + String(Date.now()).slice(-8)},now(),'active')`;
    const id = await obligation();
    const key = randomUUID();
    await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        service.initiate(
          userId,
          id,
          i < 4 ? key : randomUUID(),
          '237677777770',
          'MTN',
        ),
      ),
    );
    assert.equal(calls, 1, 'Concurrent requests must send only one collect');
    const [a] = (await service.get(userId, id)).attempts;
    await assert.rejects(
      service.initiate(userId, id, key, '237677777771', 'MTN'),
    );
    await assert.rejects(service.get(randomUUID(), id));
    await assert.rejects(
      service.initiate(
        userId,
        randomUUID(),
        randomUUID(),
        '237677777770',
        'MTN',
      ),
    );
    assert.equal(calls, 1);
    await assert.rejects(
      service.callback({ reference: a.paymentReference, signature: 'invalid' }),
    );
    const wrongAlgorithm = new JwtService().sign(
      { source: 'CamPay' },
      { secret, algorithm: 'HS384' },
    );
    await assert.rejects(
      service.callback({
        reference: a.paymentReference,
        signature: wrongAlgorithm,
      }),
    );
    assert.equal(lookups, 0, 'Invalid callbacks must not query provider');
    const transaction = records.get(a.paymentReference);
    // A signed callback can lie about amount/status: only provider lookup is trusted.
    await service.callback({
      reference: a.paymentReference,
      signature,
      status: 'SUCCESSFUL',
    });
    assert.equal((await service.get(userId, id)).status, 'due');
    transaction.amount = 99;
    transaction.status = 'SUCCESSFUL';
    await service.callback({ reference: a.paymentReference, signature });
    assert.equal((await service.get(userId, id)).status, 'due');
    transaction.amount = 100;
    await Promise.all(
      Array.from({ length: 4 }, () =>
        service.callback({ reference: a.paymentReference, signature }),
      ),
    );
    assert.equal((await service.get(userId, id)).status, 'paid');
    transaction.status = 'FAILED';
    await service.callback({ reference: a.paymentReference, signature });
    assert.equal(
      (await service.get(userId, id)).attempts[0].status,
      'successful',
    );
    await assert.rejects(
      service.initiate(userId, id, randomUUID(), '237677777770', 'MTN'),
    );
    const events =
      await db.$queryRaw`SELECT count(*)::int AS n FROM payment_events WHERE attempt_id=${a.id}::uuid AND provider_status='SUCCESSFUL'`;
    assert.equal(events[0].n, 1);
    console.log(
      'PASS: concurrent initiation, authorization, idempotency, callback verification and monotonic success',
    );

    loseResponse = true;
    const lost = await obligation();
    await service.initiate(userId, lost, randomUUID(), '237677777770', 'MTN');
    await service.initiate(
      userId,
      lost,
      randomUUID(),
      '237677777770',
      'ORANGE',
    );
    assert.equal(calls, 2, 'Unknown outcomes must block another wallet charge');
    const unknown = (await service.get(userId, lost)).attempts[0];
    await db.$executeRaw`UPDATE payment_attempts SET next_poll_at=now() WHERE id=${unknown.id}::uuid`;
    await service.tick();
    assert.equal(
      (await service.get(userId, lost)).attempts[0].status,
      'review',
    );
    const recovered = [...records.values()].find(
      (r) => r.external_reference === unknown.id,
    );
    recovered.status = 'SUCCESSFUL';
    await service.callback({ reference: recovered.reference, signature });
    assert.equal((await service.get(userId, lost)).status, 'paid');
    console.log(
      'PASS: lost collect response remains locked and verified callback recovers settlement',
    );

    loseResponse = false;
    const polling = await obligation();
    await service.initiate(
      userId,
      polling,
      randomUUID(),
      '237677777770',
      'MTN',
    );
    const pending = (await service.get(userId, polling)).attempts[0];
    await db.$executeRaw`UPDATE payment_attempts SET next_poll_at=now() WHERE id=${pending.id}::uuid`;
    const before = lookups;
    await Promise.all([service.tick(), worker2.tick()]);
    assert.equal(lookups - before, 1, 'Only one worker may claim a payment');
    const [scheduled] =
      await db.$queryRaw`SELECT poll_count,next_poll_at>now() AS scheduled FROM payment_attempts WHERE id=${pending.id}::uuid`;
    assert.equal(scheduled.poll_count, 1);
    assert.equal(scheduled.scheduled, true);
    assert.deepEqual(
      [0, 1, 2, 3, 8, 100].map(pollDelay),
      [10, 20, 40, 80, 1800, 1800],
    );
    records.get(pending.paymentReference).status = 'FAILED';
    await db.$executeRaw`UPDATE payment_attempts SET next_poll_at=now() WHERE id=${pending.id}::uuid`;
    await worker2.tick();
    assert.equal(
      (await service.get(userId, polling)).attempts[0].status,
      'failed',
    );
    await service.initiate(
      userId,
      polling,
      randomUUID(),
      '237677777770',
      'MTN',
    );
    assert.equal(
      calls,
      4,
      'A provider-confirmed failure permits an explicit new attempt',
    );
    await assert.rejects(db.$executeRaw`
      INSERT INTO payment_attempts(obligation_id,idempotency_key,phone,method)
      VALUES (${polling}::uuid,${randomUUID()}::uuid,'237677777770','MTN')`);
    records.get(pending.paymentReference).status = 'SUCCESSFUL';
    await service.callback({ reference: pending.paymentReference, signature });
    const afterLateSuccess = await service.get(userId, polling);
    assert.equal(afterLateSuccess.status, 'paid');
    assert.equal(
      afterLateSuccess.attempts.find((a) => a.id !== pending.id).errorCode,
      'settlement_review',
    );
    console.log(
      'PASS: durable worker leases, increasing delays, final state stops and explicit retry',
    );
  } finally {
    for (const id of obligations) {
      await db.$executeRaw`DELETE FROM payment_events WHERE attempt_id IN (SELECT id FROM payment_attempts WHERE obligation_id=${id}::uuid)`;
      await db.$executeRaw`DELETE FROM payment_attempts WHERE obligation_id=${id}::uuid`;
      await db.$executeRaw`DELETE FROM payment_obligations WHERE id=${id}::uuid`;
    }
    await db.$executeRaw`DELETE FROM users WHERE id=${userId}::uuid`;
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
