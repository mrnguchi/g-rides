require('reflect-metadata');
require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const { randomUUID, randomInt } = require('node:crypto');
const { Test } = require('@nestjs/testing');
const request = require('supertest');
const { AppModule } = require('../dist/app.module');
const { configureApp } = require('../dist/configure-app');
const { PrismaService } = require('../dist/database/prisma.service');
const {
  OtpDeliveryService,
} = require('../dist/modules/auth/otp-delivery.service');
const {
  AuthRateLimitService,
} = require('../dist/modules/auth/auth-rate-limit.service');
const {
  AuthCryptoService,
} = require('../dist/modules/auth/auth-crypto.service');

async function run() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Development database only.');
  const messages = new Map();
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(OtpDeliveryService)
    .useValue({
      assertAvailable() {},
      async send(message) {
        messages.set(message.challengeId, message);
      },
    })
    .overrideProvider(AuthRateLimitService)
    .useValue({ async consume() {} })
    .compile();
  const app = module.createNestApplication({ logger: false });
  configureApp(app);
  await app.init();
  const db = app.get(PrismaService);
  const email = `${randomUUID()}@example.invalid`;
  const phone = `+12025550${randomInt(100, 200)}`;
  // Exercise the eight-character minimum through real signup, login, and reset.
  const password = 'Test42!a';
  const newPassword = 'Next84!b';
  const rateKey = `flow-test:${randomUUID()}`;
  const crypto = app.get(AuthCryptoService);
  const server = app.getHttpServer();
  let checks = 0;
  const fixtureIds = [];
  const post = (path, data) =>
    request(server).post(`/api/v1/auth/${path}`).send(data);
  const me = (token) =>
    request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
  try {
    assert.equal(
      await db.users.count({ where: { phone } }),
      0,
      'Choose another fixture phone',
    );
    await post('register', {
      fullName: 'Test',
      email,
      phone,
      password,
      role: 'admin',
      channel: 'email',
    }).expect(400);
    checks++;
    const registration = (
      await post('register', {
        fullName: 'Auth flow fixture',
        email,
        phone,
        password,
        role: 'owner',
        channel: 'email',
      }).expect(201)
    ).body;
    const fixture = await db.users.findUniqueOrThrow({ where: { email } });
    fixtureIds.push(fixture.id);
    assert.equal(registration.code, undefined);
    checks++;
    await me(registration.registrationToken).expect(401);
    checks++;
    let challenge = messages.get(registration.challengeId);
    assert.ok(challenge);
    const wrongCode = challenge.code === '000000' ? '000001' : '000000';
    await post('verify-signup', {
      registrationToken: registration.registrationToken,
      challengeId: challenge.challengeId,
      code: wrongCode,
    }).expect(400);
    assert.equal(
      (
        await db.verification_challenges.findUniqueOrThrow({
          where: { id: challenge.challengeId },
        })
      ).attempt_count,
      1,
    );
    checks++;
    for (let attempt = 1; attempt < 5; attempt++) {
      await post('verify-signup', {
        registrationToken: registration.registrationToken,
        challengeId: challenge.challengeId,
        code: wrongCode,
      }).expect(400);
    }
    await post('verify-signup', {
      registrationToken: registration.registrationToken,
      challengeId: challenge.challengeId,
      code: challenge.code,
    }).expect(400);
    checks++;
    const resend = (
      await post('resend-verification', {
        registrationToken: registration.registrationToken,
        channel: 'email',
      }).expect(200)
    ).body;
    await post('verify-signup', {
      registrationToken: registration.registrationToken,
      challengeId: challenge.challengeId,
      code: challenge.code,
    }).expect(400);
    checks++;
    challenge = messages.get(resend.challengeId);
    const simultaneous = await Promise.all(
      [0, 1].map(() =>
        post('verify-signup', {
          registrationToken: registration.registrationToken,
          challengeId: challenge.challengeId,
          code: challenge.code,
        }),
      ),
    );
    assert.deepEqual(
      simultaneous.map((response) => response.status).sort(),
      [200, 400],
    );
    checks++;
    const verification = simultaneous.find(
      (response) => response.status === 200,
    ).body;
    assert.equal(verification.user.emailVerified, true);
    assert.equal(verification.user.phoneVerified, false);
    assert.deepEqual(verification.user.roles, [
      { role: 'owner', status: 'pending' },
    ]);
    checks++;
    await post('verify-signup', {
      registrationToken: registration.registrationToken,
      challengeId: challenge.challengeId,
      code: challenge.code,
    }).expect(400);
    checks++;
    await me(verification.accessToken).expect(200);
    checks++;
    const login = (
      await post('login', { identifier: phone, password }).expect(200)
    ).body;
    assert.equal(login.status, 'authenticated');
    checks++;
    const rotated = (
      await post('refresh', { refreshToken: login.refreshToken }).expect(200)
    ).body;
    await post('refresh', { refreshToken: login.refreshToken }).expect(401);
    await me(rotated.accessToken).expect(401);
    checks++;
    const recoveryUnknown = (
      await post('forgot-password', { identifier: phone }).expect(200)
    ).body;
    assert.equal(messages.has(recoveryUnknown.challengeId), false);
    checks++;
    const recovery = (
      await post('forgot-password', { identifier: email }).expect(200)
    ).body;
    assert.equal(recovery.message, recoveryUnknown.message);
    const recoveryCode = messages.get(recovery.challengeId).code;
    await post('reset-password', {
      challengeId: recovery.challengeId,
      code: recoveryCode,
      newPassword,
    }).expect(200);
    await me(verification.accessToken).expect(401);
    await post('login', { identifier: email, password }).expect(401);
    checks++;
    await post('reset-password', {
      challengeId: recovery.challengeId,
      code: recoveryCode,
      newPassword,
    }).expect(400);
    checks++;
    const updatedLogin = (
      await post('login', {
        identifier: email.toUpperCase(),
        password: newPassword,
      }).expect(200)
    ).body;
    await request(server)
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${updatedLogin.accessToken}`)
      .expect(204);
    await me(updatedLogin.accessToken).expect(401);
    checks++;
    const phoneEmail = `phone-${email}`;
    const secondPhone = `${phone.slice(0, -2)}${((Number(phone.slice(-2)) + 1) % 100).toString().padStart(2, '0')}`;
    const phoneRegistration = (
      await post('register', {
        fullName: 'Phone fixture',
        email: phoneEmail,
        phone: secondPhone,
        password,
        role: 'renter',
        channel: 'phone',
      }).expect(201)
    ).body;
    fixtureIds.push(
      (await db.users.findUniqueOrThrow({ where: { email: phoneEmail } })).id,
    );
    const phoneCode = messages.get(phoneRegistration.challengeId);
    const phoneVerification = (
      await post('verify-signup', {
        registrationToken: phoneRegistration.registrationToken,
        challengeId: phoneRegistration.challengeId,
        code: phoneCode.code,
      }).expect(200)
    ).body;
    assert.equal(phoneVerification.user.phoneVerified, true);
    assert.equal(phoneVerification.user.emailVerified, false);
    assert.deepEqual(phoneVerification.user.roles, [
      { role: 'renter', status: 'active' },
    ]);
    checks++;
    // Verifying either contact once is sufficient, even when later logging in with the other one.
    for (const [identifier, accountPassword] of [
      [phoneEmail, password],
      [secondPhone, password],
      [email, newPassword],
      [phone, newPassword],
    ]) {
      const codesBeforeLogin = messages.size;
      const signedIn = (await post('login', { identifier, password: accountPassword }).expect(200)).body;
      assert.equal(signedIn.status, 'authenticated');
      assert.equal(signedIn.challengeId, undefined);
      assert.equal(signedIn.registrationToken, undefined);
      assert.equal(messages.size, codesBeforeLogin);
      await request(server).post('/api/v1/auth/logout').set('Authorization', `Bearer ${signedIn.accessToken}`).expect(204);
      const signedInAgain = (await post('login', { identifier, password: accountPassword }).expect(200)).body;
      assert.equal(signedInAgain.status, 'authenticated');
      assert.equal(messages.size, codesBeforeLogin);
      checks++;
    }
    // Minimal signup works with either contact; omitted contacts remain NULL, never placeholders.
    for (const contact of [{email:randomUUID()+'@example.invalid'},{phone:'+12025553'+randomInt(100,999)}]) {
      const channel=contact.email?'email':'phone';
      const identifier=contact.email ?? contact.phone;
      const created=(await post('register',{fullName:'Single contact fixture',...contact,password,role:'renter'}).expect(201)).body;
      const account=await db.users.findFirstOrThrow({where:contact}); fixtureIds.push(account.id);
      assert.equal(channel==='email'?account.phone:account.email,null);
      assert.equal(created.channel,channel);
      const sent=messages.get(created.challengeId); assert.equal(sent.destination,identifier);
      const verified=(await post('verify-signup',{registrationToken:created.registrationToken,challengeId:created.challengeId,code:sent.code}).expect(200)).body;
      assert.equal(verified.user[channel+'Verified'],true);
      assert.equal((await post('login',{identifier,password}).expect(200)).body.status,'authenticated');
      await post('register',{fullName:'Duplicate',...contact,password,role:'renter'}).expect(409);
      const recovery=(await post('forgot-password',{identifier}).expect(200)).body;
      assert.ok(messages.has(recovery.challengeId));
      checks++;
    }
    await post('register',{fullName:'No contact',password,role:'renter'}).expect(400); checks++;
    await post('register',{fullName:'Wrong channel',email:randomUUID()+'@example.invalid',password,role:'renter',channel:'phone'}).expect(400); checks++;
    const limiter = new AuthRateLimitService(db, crypto);
    await limiter.consume(rateKey, 1, 60);
    await assert.rejects(
      limiter.consume(rateKey, 1, 60),
      (error) => error.getStatus() === 429,
    );
    checks++;
    console.log(
      `${checks} authentication integration checks passed. Test delivery stayed in memory.`,
    );
  } finally {
    // Delete only the account created by this run, never pre-existing records.
    for (const fixtureId of fixtureIds)
      await db.$transaction(async (tx) => {
        await tx.verification_challenges.deleteMany({
          where: { user_id: fixtureId },
        });
        await tx.auth_sessions.deleteMany({ where: { user_id: fixtureId } });
        await tx.auth_identities.deleteMany({ where: { user_id: fixtureId } });
        await tx.password_credentials.deleteMany({
          where: { user_id: fixtureId },
        });
        await tx.user_roles.deleteMany({ where: { user_id: fixtureId } });
        await tx.users.delete({ where: { id: fixtureId } });
      });
    await db.auth_rate_limits.deleteMany({
      where: { key_hash: crypto.digest(`rate:${rateKey}`) },
    });
    await app.close();
  }
}
run().catch((error) => {
  console.error('Authentication integration check failed:', error.message);
  process.exitCode = 1;
});
