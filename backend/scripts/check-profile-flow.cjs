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
  CloudinaryService,
} = require('../dist/modules/profile/cloudinary.service');
const { ProfileService } = require('../dist/modules/profile/profile.service');
const {
  AuthCryptoService,
} = require('../dist/modules/auth/auth-crypto.service');

async function run() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Development database only.');
  const removed = [];
  let failUpload = false;
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CloudinaryService)
    .useValue({
      async uploadAvatar(id) {
        if (failUpload)
          throw new (require('@nestjs/common').ServiceUnavailableException)(
            'Photo upload unavailable',
          );
        return {
          url: 'https://res.cloudinary.com/test/image/upload/fixture.jpg',
          publicId: `grides/profiles/${id}/${randomUUID()}`,
        };
      },
      async remove(id) {
        removed.push(id);
      },
    })
    .compile();
  const app = module.createNestApplication({ logger: false });
  configureApp(app);
  await app.init();
  const db = app.get(PrismaService);
  const id = randomUUID();
  let created = false;
  try {
    await db.users.create({
      data: {
        id,
        full_name: 'Profile fixture',
        email: `${id}@example.invalid`,
        phone: `+1202${randomInt(1000000, 9999999)}`,
        phone_verified_at: new Date(),
        status: 'active',
        registration_expires_at: null,
        user_roles: {
          create: { role: 'renter', status: 'active', granted_at: new Date() },
        },
      },
    });
    created = true;
    const session = await db.$transaction((tx) =>
      app.get(SessionService).create(tx, id),
    );
    const api = (verb, path) =>
      request(app.getHttpServer())
        [verb](`/api/v1/profile/${path}`)
        .set('Authorization', `Bearer ${session.accessToken}`);
    await request(app.getHttpServer()).get('/api/v1/profile/me').expect(401);
    let profile = (await api('get', 'me').expect(200)).body;
    assert.equal(profile.language, 'en');
    assert.equal(profile.identityStatus, 'not_submitted');
    assert.equal(profile.emailVerified, false);
    assert.equal(profile.phoneVerified, true);
    await api('patch', 'me')
      .send({
        fullName: '  Updated name  ',
        language: 'fr',
        notifications: { messages: false },
      })
      .expect(200);
    await api('patch', 'me')
      .send({ notifications: { bookings: false } })
      .expect(200);
    profile = (await api('get', 'me').expect(200)).body;
    assert.equal(profile.fullName, 'Updated name');
    assert.equal(profile.language, 'fr');
    assert.equal(profile.notifications.messages, false);
    assert.equal(profile.notifications.bookings, false);
    assert.equal(profile.notifications.payments, true);
    for (const payload of [
      { email: 'new@example.invalid' },
      { userId: randomUUID() },
      { photoUrl: 'https://evil.test' },
      { identityStatus: 'verified' },
      { language: null },
      { notifications: { messages: null } },
    ])
      await api('patch', 'me').send(payload).expect(400);
    await api('patch', 'owner').send({ displayName: 'Garage' }).expect(403);
    await db.user_roles.create({
      data: {
        user_id: id,
        role: 'owner',
        status: 'active',
        granted_at: new Date(),
      },
    });
    await api('patch', 'owner')
      .send({
        displayName: 'My rentals',
        city: 'Douala',
        introduction: 'Welcome.',
      })
      .expect(200);
    assert.equal((await api('get', 'me')).body.owner.city, 'Douala');
    await api('post', 'photo').expect(400);
    await api('post', 'photo')
      .attach('photo', Buffer.alloc(5 * 1024 * 1024 + 1), 'large.jpg')
      .expect(413);
    await api('post', 'photo')
      .attach('photo', Buffer.from('fixture'), 'avatar.jpg')
      .expect(201);
    const first = await db.user_profiles.findUniqueOrThrow({
      where: { user_id: id },
    });
    assert.ok(first.photo_public_id);
    assert.ok(first.photo_url);
    failUpload = true;
    await api('post', 'photo')
      .attach('photo', Buffer.from('fixture'), 'avatar.jpg')
      .expect(503);
    assert.equal(
      (await db.user_profiles.findUniqueOrThrow({ where: { user_id: id } }))
        .photo_public_id,
      first.photo_public_id,
    );
    failUpload = false;
    await api('post', 'photo')
      .attach('photo', Buffer.from('fixture'), 'avatar.jpg')
      .expect(201);
    await app.get(ProfileService).cleanup(id);
    assert.ok(removed.includes(first.photo_public_id));
    await api('delete', 'photo').expect(200);
    await app.get(ProfileService).cleanup(id);
    assert.equal((await api('get', 'me')).body.photoUrl, null);
    assert.equal(
      (await db.users.findUniqueOrThrow({ where: { id } })).email_verified_at,
      null,
    );
    console.log(
      'Profile integration passed: authentication, persistence, protected fields, owner permissions, upload limits, replacement, failure recovery and removal. Cloudinary was mocked.',
    );
  } finally {
    if (created) {
      await app.get(ProfileService).cleanup(id);
      await db.auth_rate_limits.deleteMany({
        where: {
          key_hash: app
            .get(AuthCryptoService)
            .digest(`rate:profile-photo:${id}`),
        },
      });
      await db.auth_sessions.deleteMany({ where: { user_id: id } });
      await db.user_roles.deleteMany({ where: { user_id: id } });
      await db.users.delete({ where: { id } });
    }
    await app.close();
  }
}
run().catch((error) => {
  console.error('Profile integration failed:', error.message);
  process.exitCode = 1;
});
