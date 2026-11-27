require('reflect-metadata');
require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const { randomUUID, randomInt } = require('node:crypto');
const { Test } = require('@nestjs/testing');
const { ConfigService } = require('@nestjs/config');
const { PDFDocument } = require('pdf-lib');
const sharp = require('sharp');
const request = require('supertest');
const { AppModule } = require('../dist/app.module');
const { configureApp } = require('../dist/configure-app');
const { PrismaService } = require('../dist/database/prisma.service');
const { SessionService } = require('../dist/modules/auth/session.service');
const {
  AuthCryptoService,
} = require('../dist/modules/auth/auth-crypto.service');
const {
  LicenceStorageService,
} = require('../dist/modules/licences/licence-storage.service');
const { LicenceService } = require('../dist/modules/licences/licence.service');

async function run() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Development database only.');
  const validator = new LicenceStorageService(new ConfigService(process.env));
  const stored = new Set();
  let failUpload = false;
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(LicenceStorageService)
    .useValue({
      prepare: validator.prepare.bind(validator),
      async upload(id) {
        if (failUpload)
          throw new (require('@nestjs/common').ServiceUnavailableException)();
        stored.add(id);
      },
      async remove(id) {
        stored.delete(id);
      },
      accessUrl() {
        return 'https://example.invalid/temporary-document';
      },
    })
    .compile();
  const app = module.createNestApplication({ logger: false });
  configureApp(app);
  await app.init();
  const db = app.get(PrismaService);
  const ids = [],
    tokens = [];
  try {
    for (let index = 0; index < 3; index++) {
      const id = randomUUID();
      await db.users.create({
        data: {
          id,
          full_name: 'Licence integration fixture',
          email: `${id}@example.invalid`,
          phone: `+1202${randomInt(1000000, 9999999)}`,
          status: 'active',
          phone_verified_at: new Date(),
          registration_expires_at: null,
        },
      });
      ids.push(id);
      tokens.push(
        (await db.$transaction((tx) => app.get(SessionService).create(tx, id)))
          .accessToken,
      );
    }
    const api = (who, verb, path) =>
      request(app.getHttpServer())
        [verb](`/api/v1/licences/${path}`)
        .set('Authorization', `Bearer ${tokens[who]}`);
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const bytes = Buffer.from(await pdf.save());
    const photo = await sharp({
      create: { width: 30, height: 20, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer();
    await request(app.getHttpServer()).get('/api/v1/licences/me').expect(401);
    assert.equal((await api(0, 'get', 'me')).body.status, 'not_submitted');
    await api(0, 'post', 'me').attach('front', photo, 'front.png').expect(400);
    await api(0, 'post', 'me')
      .attach('pdf', bytes, 'licence.pdf')
      .attach('front', photo, 'front.png')
      .expect(400);
    await api(0, 'post', 'me')
      .attach('pdf', Buffer.from('fake PDF'), 'licence.pdf')
      .expect(400);
    await api(0, 'post', 'me')
      .field('status', 'approved')
      .attach('pdf', bytes, 'licence.pdf')
      .expect(400);
    await api(0, 'post', 'me')
      .attach('pdf', Buffer.alloc(10 * 1024 * 1024 + 1), 'large.pdf')
      .expect(413);
    failUpload = true;
    await api(0, 'post', 'me').attach('pdf', bytes, 'licence.pdf').expect(503);
    assert.equal((await api(0, 'get', 'me')).body.status, 'not_submitted');
    assert.equal(stored.size, 0);
    failUpload = false;
    let result = (
      await api(0, 'post', 'me')
        .attach('front', photo, 'front.png')
        .attach('back', photo, 'back.png')
        .expect(201)
    ).body;
    assert.equal(result.status, 'under_review');
    assert.equal(result.submission.files.length, 2);
    assert.equal(JSON.stringify(result).includes('public_id'), false);
    const id = result.submission.id,
      file = result.submission.files[0].id;
    await api(0, 'post', 'me').attach('pdf', bytes, 'licence.pdf').expect(409);
    await api(1, 'get', `files/${file}/access`).expect(404);
    await api(0, 'get', `files/${file}/access`).expect(200);
    await api(0, 'get', 'review-queue').expect(403);
    await api(0, 'patch', `${id}/review`)
      .send({ decision: 'approved', expiresOn: '2030-01-01' })
      .expect(403);
    await db.licence_reviewers.createMany({
      data: [{ user_id: ids[0] }, { user_id: ids[2] }],
    });
    await api(0, 'patch', `${id}/review`)
      .send({ decision: 'approved', expiresOn: '2030-01-01' })
      .expect(403);
    await api(2, 'get', `files/${file}/access`).expect(200);
    assert.ok(
      (await api(2, 'get', 'review-queue').expect(200)).body.items.some(
        (item) => item.submission.id === id,
      ),
    );
    await api(2, 'patch', `${id}/review`)
      .send({ decision: 'rejected' })
      .expect(400);
    await api(2, 'patch', `${id}/review`)
      .send({ decision: 'rejected', reason: 'The back photo is unreadable.' })
      .expect(200);
    result = (await api(0, 'get', 'me')).body;
    assert.equal(result.status, 'rejected');
    assert.ok(result.submission.rejectionReason);
    await api(2, 'patch', `${id}/review`)
      .send({ decision: 'approved', expiresOn: '2030-01-01' })
      .expect(409);
    result = (
      await api(0, 'post', 'me').attach('pdf', bytes, 'licence.pdf').expect(201)
    ).body;
    const replacement = result.submission.id;
    assert.notEqual(replacement, id);
    await api(2, 'patch', `${replacement}/review`)
      .send({ decision: 'approved', expiresOn: '2020-01-01' })
      .expect(400);
    await api(2, 'patch', `${replacement}/review`)
      .send({ decision: 'approved', expiresOn: '2030-02-31' })
      .expect(400);
    await api(2, 'patch', `${replacement}/review`)
      .send({ decision: 'approved', expiresOn: '2030-01-01' })
      .expect(200);
    assert.equal((await api(0, 'get', 'me')).body.status, 'approved');
    await db.licence_submissions.update({
      where: { id: replacement },
      data: { expires_on: new Date('2020-01-01') },
    });
    assert.equal((await api(0, 'get', 'me')).body.status, 'expired');
    assert.equal(
      await db.licence_upload_cleanup.count({
        where: { public_id: { startsWith: `grides/licences/${ids[0]}/` } },
      }),
      0,
    );
    const orphan = `grides/licences/${ids[0]}/orphan.pdf`;
    stored.add(orphan);
    await db.licence_upload_cleanup.create({
      data: { public_id: orphan, created_at: new Date(Date.now() - 7200000) },
    });
    await app.get(LicenceService).cleanup();
    assert.equal(stored.has(orphan), false);
    console.log(
      'Licence integration passed: photo/PDF validation, auth, private access, reviewer permissions, self-review prevention, rejection/resubmission, expiry, upload failure recovery and cleanup. Cloudinary transport mocked.',
    );
  } finally {
    for (const id of ids) {
      await db.licence_submissions.deleteMany({ where: { user_id: id } });
      await db.licence_upload_cleanup.deleteMany({
        where: { public_id: { startsWith: `grides/licences/${id}/` } },
      });
      await db.auth_rate_limits.deleteMany({
        where: {
          key_hash: {
            in: ['licence-submit', 'licence-access'].map((key) =>
              app.get(AuthCryptoService).digest(`rate:${key}:${id}`),
            ),
          },
        },
      });
      await db.auth_sessions.deleteMany({ where: { user_id: id } });
    }
    await db.users.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  }
}
run().catch((error) => {
  console.error('Licence integration failed:', error.message);
  process.exitCode = 1;
});
