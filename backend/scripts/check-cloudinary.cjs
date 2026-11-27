require('reflect-metadata');
require('dotenv').config({ quiet: true });
const { randomUUID } = require('node:crypto');
const { ConfigService } = require('@nestjs/config');
const sharp = require('sharp');
const {
  CloudinaryService,
} = require('../dist/modules/profile/cloudinary.service');

async function run() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Development check only.');
  const media = new CloudinaryService(
    new ConfigService({
      CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
      CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
      CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
    }),
  );
  const image = await sharp({
    create: { width: 32, height: 32, channels: 3, background: '#3355CC' },
  })
    .png()
    .toBuffer();
  let uploaded;
  try {
    uploaded = await media.uploadAvatar(randomUUID(), image);
    if (!uploaded.url.startsWith('https://'))
      throw new Error('Expected an HTTPS image URL.');
    console.log('Cloudinary upload succeeded.');
  } finally {
    if (uploaded) {
      await media.remove(uploaded.publicId);
      console.log('Cloudinary test image deleted.');
    }
  }
}
run().catch(() => {
  console.error(
    'Cloudinary check failed. Check backend credentials and network access.',
  );
  process.exitCode = 1;
});
