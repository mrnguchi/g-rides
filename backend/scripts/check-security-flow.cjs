require('reflect-metadata');
require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const { randomUUID, randomInt } = require('node:crypto');
const { Test } = require('@nestjs/testing');
const request = require('supertest');
const { AppModule } = require('../dist/app.module');
const { configureApp } = require('../dist/configure-app');
const { PrismaService } = require('../dist/database/prisma.service');
const { SessionService } = require('../dist/modules/auth/session.service');
const {
  AuthCryptoService,
} = require('../dist/modules/auth/auth-crypto.service');
const {
  OtpDeliveryService,
} = require('../dist/modules/auth/otp-delivery.service');
const {
  AuthRateLimitService,
} = require('../dist/modules/auth/auth-rate-limit.service');

async function run() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Development database only.');
  const codes = new Map();
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(OtpDeliveryService)
    .useValue({
      assertAvailable() {},
      async send(value) {
        codes.set(value.challengeId, value.code);
      },
    })
    .overrideProvider(AuthRateLimitService)
    .useValue({ async consume() {} })
    .compile();
  const app = module.createNestApplication({ logger: false });
  configureApp(app);
  await app.init();
  const db = app.get(PrismaService),
    crypto = app.get(AuthCryptoService);
  const ids = [],
    sessions = [];
  const password = 'Start42!',
    nextPassword = 'Next123!';
  const createSession = (id) =>
    db.$transaction((tx) => app.get(SessionService).create(tx, id));
  try {
    for (let index = 0; index < 2; index++) {
      const id = randomUUID();
      await db.users.create({
        data: {
          id,
          full_name: 'Security fixture',
          email: `${id}@example.invalid`,
          phone: `+1202${randomInt(1000000, 9999999)}`,
          status: 'active',
          phone_verified_at: new Date(),
          registration_expires_at: null,
          password_credentials: {
            create: { password_hash: await crypto.hashPassword(password) },
          },
        },
      });
      ids.push(id);
      sessions.push(await createSession(id));
    }
    const api = (token, method, path) =>
      request(app.getHttpServer())
        [method](`/api/v1/auth/${path}`)
        .set('Authorization', `Bearer ${token}`);
    const primary = sessions[0].accessToken;
    let other = await createSession(ids[0]);
    await request(app.getHttpServer())
      .get('/api/v1/auth/security/sessions')
      .expect(401);
    let list = (await api(primary, 'get', 'security/sessions').expect(200)).body
      .sessions;
    assert.equal(list.length, 2);
    assert.equal(list.filter((s) => s.current).length, 1);
    assert.ok(list.find((s) => s.current).lastActiveAt);
    assert.equal(JSON.stringify(list).includes('token'), false);
    const currentId = list.find((s) => s.current).id;
    const foreignId = (
      await api(sessions[1].accessToken, 'get', 'security/sessions')
    ).body.sessions[0].id;
    await api(primary, 'delete', `security/sessions/${foreignId}`).expect(404);
    await api(primary, 'delete', `security/sessions/${currentId}`).expect(400);
    await api(
      primary,
      'delete',
      `security/sessions/${list.find((s) => !s.current).id}`,
    ).expect(200);
    await api(other.accessToken, 'get', 'me').expect(401);
    await api(primary, 'get', 'me').expect(200);
    other = await createSession(ids[0]);
    await api(primary, 'delete', 'security/sessions/others').expect(200);
    await api(other.accessToken, 'get', 'me').expect(401);
    other = await createSession(ids[0]);
    await api(primary, 'post', 'security/password')
      .send({ currentPassword: 'wrong', newPassword: nextPassword })
      .expect(400);
    await api(primary, 'post', 'security/password')
      .send({ currentPassword: password, newPassword: 'short' })
      .expect(400);
    await api(primary, 'post', 'security/password')
      .send({ currentPassword: password, newPassword: password })
      .expect(400);
    const recovery = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .send({
          identifier: (await db.users.findUnique({ where: { id: ids[0] } }))
            .phone,
        })
        .expect(200)
    ).body;
    await api(primary, 'post', 'security/password')
      .send({ currentPassword: password, newPassword: nextPassword })
      .expect(200);
    await api(primary, 'get', 'me').expect(200);
    await api(other.accessToken, 'get', 'me').expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: other.refreshToken })
      .expect(401);
    const credential = await db.password_credentials.findUnique({
      where: { user_id: ids[0] },
    });
    assert.equal(
      await crypto.checkPassword(password, credential.password_hash),
      false,
    );
    assert.equal(
      await crypto.checkPassword(nextPassword, credential.password_hash),
      true,
    );
    assert.ok(
      (
        await db.verification_challenges.findUnique({
          where: { id: recovery.challengeId },
        })
      ).invalidated_at,
    );
    await api(primary, 'post', 'security/contact/request')
      .send({ channel: 'phone' })
      .expect(400);
    let challenge = (
      await api(primary, 'post', 'security/contact/request')
        .send({ channel: 'email' })
        .expect(200)
    ).body;
    const code = codes.get(challenge.challengeId);
    await api(sessions[1].accessToken, 'post', 'security/contact/verify')
      .send({ challengeId: challenge.challengeId, code })
      .expect(400);
    await api(primary, 'post', 'security/contact/verify')
      .send({
        challengeId: challenge.challengeId,
        code: code === '000000' ? '111111' : '000000',
      })
      .expect(400);
    assert.equal(
      (
        await db.verification_challenges.findUnique({
          where: { id: challenge.challengeId },
        })
      ).attempt_count,
      1,
    );
    await api(primary, 'post', 'security/contact/verify')
      .send({ challengeId: challenge.challengeId, code })
      .expect(200);
    assert.equal((await api(primary, 'get', 'me')).body.emailVerified, true);
    await api(primary, 'post', 'security/contact/verify')
      .send({ challengeId: challenge.challengeId, code })
      .expect(400);
    await api(primary, 'post', 'security/contact/request')
      .send({ channel: 'email' })
      .expect(400);
    // Codes issued for recovery cannot verify a contact, and resend invalidates the old code.
    challenge = (
      await api(
        sessions[1].accessToken,
        'post',
        'security/contact/request',
      ).send({ channel: 'email' })
    ).body;
    const replaced = (
      await api(
        sessions[1].accessToken,
        'post',
        'security/contact/request',
      ).send({ channel: 'email' })
    ).body;
    await api(sessions[1].accessToken, 'post', 'security/contact/verify')
      .send({
        challengeId: challenge.challengeId,
        code: codes.get(challenge.challengeId),
      })
      .expect(400);
    await api(sessions[1].accessToken, 'post', 'security/contact/verify')
      .send({
        challengeId: replaced.challengeId,
        code: codes.get(replaced.challengeId),
      })
      .expect(200);
    const freshRecovery = (
      await request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .send({ identifier: `${ids[0]}@example.invalid` })
    ).body;
    await api(primary, 'post', 'security/contact/verify')
      .send({
        challengeId: freshRecovery.challengeId,
        code: codes.get(freshRecovery.challengeId),
      })
      .expect(400);
    console.log(
      'Security integration passed: authenticated sessions, ownership, individual/all-other revocation, password validation, current session preserved, old refresh rejected, recovery invalidation, contact verification, attempt persistence, resend and replay protection. OTP delivery and throttling mocked.',
    );
  } finally {
    for (const id of ids) {
      await db.verification_challenges.deleteMany({ where: { user_id: id } });
      await db.auth_sessions.deleteMany({ where: { user_id: id } });
      await db.password_credentials.deleteMany({ where: { user_id: id } });
      await db.users.delete({ where: { id } });
    }
    await app.close();
  }
}
run().catch((error) => {
  console.error('Security integration failed:', error.message);
  process.exitCode = 1;
});
