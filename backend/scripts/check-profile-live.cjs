require('reflect-metadata');
require('dotenv').config({ quiet: true });
const { randomUUID, randomInt } = require('node:crypto');
const { NestFactory } = require('@nestjs/core');
const sharp = require('sharp');
const { AppModule } = require('../dist/app.module');
const { PrismaService } = require('../dist/database/prisma.service');
const { SessionService } = require('../dist/modules/auth/session.service');
const {
  CloudinaryService,
} = require('../dist/modules/profile/cloudinary.service');
const {
  AuthCryptoService,
} = require('../dist/modules/auth/auth-crypto.service');

// Uses the running HTTP server, a temporary account, and one generated photo.
async function main() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Development check only.');
  const base = process.argv[2] ?? 'http://127.0.0.1:3000/api/v1';
  const context = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
  });
  const db = context.get(PrismaService);
  if (process.argv[2] === '--cleanup') {
    try {
      const fixtures = await db.users.findMany({
        where: {
          full_name: 'Profile save confirmed',
          email: { endsWith: '@example.invalid' },
        },
      });
      for (const fixture of fixtures) {
        if (fixture.email !== `${fixture.id}@example.invalid`) continue;
        const jobs = await db.media_cleanup_jobs.findMany({
          where: {
            public_id: { startsWith: `grides/profiles/${fixture.id}/` },
          },
        });
        for (const job of jobs) {
          await context.get(CloudinaryService).remove(job.public_id);
          await db.media_cleanup_jobs.deleteMany({
            where: { public_id: job.public_id },
          });
        }
        await db.auth_rate_limits.deleteMany({
          where: {
            key_hash: context
              .get(AuthCryptoService)
              .digest(`rate:profile-photo:${fixture.id}`),
          },
        });
        await db.auth_sessions.deleteMany({ where: { user_id: fixture.id } });
        await db.users.delete({ where: { id: fixture.id } });
      }
      console.log('Live profile fixtures cleaned up.');
    } finally {
      await context.close();
    }
    return;
  }
  const id = randomUUID();
  let created = false;
  try {
    await db.users.create({
      data: {
        id,
        full_name: 'Profile connection fixture',
        email: `${id}@example.invalid`,
        phone: `+1202${randomInt(1000000, 9999999)}`,
        phone_verified_at: new Date(),
        status: 'active',
        registration_expires_at: null,
      },
    });
    created = true;
    const session = await db.$transaction((tx) =>
      context.get(SessionService).create(tx, id),
    );
    async function call(method, path, body, multipart = false) {
      const response = await fetch(`${base}/profile/${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          ...(multipart ? {} : { 'Content-Type': 'application/json' }),
        },
        body:
          body === undefined
            ? undefined
            : multipart
              ? body
              : JSON.stringify(body),
        signal: AbortSignal.timeout(40000),
      });
      console.log(`${method} /profile/${path}: HTTP ${response.status}`);
      if (!response.ok)
        throw new Error(`Profile route returned HTTP ${response.status}`);
      return response.json();
    }
    await call('GET', 'me');
    const saved = await call('PATCH', 'me', {
      fullName: 'Profile save confirmed',
    });
    if (saved.fullName !== 'Profile save confirmed')
      throw new Error('Name was not saved');
    const image = await sharp({
      create: { width: 32, height: 32, channels: 3, background: '#3355CC' },
    })
      .jpeg()
      .toBuffer();
    const form = new FormData();
    form.append(
      'photo',
      new Blob([image], { type: 'image/jpeg' }),
      'connection-test.jpg',
    );
    const uploaded = await call('POST', 'photo', form, true);
    if (!uploaded.photoUrl) throw new Error('Photo was not saved');
    await call('DELETE', 'photo');
    console.log('Live name update and photo upload/removal passed.');
  } finally {
    if (created) {
      const profile = await db.user_profiles.findUnique({
        where: { user_id: id },
      });
      const jobs = await db.media_cleanup_jobs.findMany({
        where: { public_id: { startsWith: `grides/profiles/${id}/` } },
      });
      const ids = new Set(
        [profile?.photo_public_id, ...jobs.map((job) => job.public_id)].filter(
          Boolean,
        ),
      );
      for (const publicId of ids) {
        await context.get(CloudinaryService).remove(publicId);
        await db.media_cleanup_jobs.deleteMany({
          where: { public_id: publicId },
        });
      }
      await db.auth_rate_limits.deleteMany({
        where: {
          key_hash: context
            .get(AuthCryptoService)
            .digest(`rate:profile-photo:${id}`),
        },
      });
      await db.auth_sessions.deleteMany({ where: { user_id: id } });
      await db.users.delete({ where: { id } });
    }
    await context.close();
  }
}
main().catch((error) => {
  console.error('Live profile check failed:', error.message);
  process.exitCode = 1;
});
