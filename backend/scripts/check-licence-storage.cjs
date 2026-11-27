require('reflect-metadata');
require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { ConfigService } = require('@nestjs/config');
const { PDFDocument } = require('pdf-lib');
const { v2: cloudinary } = require('cloudinary');
const {
  LicenceStorageService,
} = require('../dist/modules/licences/licence-storage.service');

async function run() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Development check only.');
  const storage = new LicenceStorageService(new ConfigService(process.env));
  const id = `grides/licences/storage-check/${randomUUID()}.pdf`;
  try {
    const pdf = await PDFDocument.create();
    pdf.addPage([200, 100]);
    const prepared = await storage.prepare(Buffer.from(await pdf.save()), true);
    await storage.upload(id, prepared.buffer);
    const unsigned = cloudinary.url(id, {
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      resource_type: 'raw',
      type: 'authenticated',
      secure: true,
    });
    const denied = await fetch(unsigned);
    assert.ok(
      [401, 403, 404].includes(denied.status),
      `Unsigned document returned ${denied.status}`,
    );
    const response = await fetch(storage.accessUrl(id));
    assert.equal(
      response.status,
      200,
      `Signed download returned ${response.status}`,
    );
    assert.equal(
      Buffer.from(await response.arrayBuffer())
        .subarray(0, 5)
        .toString(),
      '%PDF-',
    );
    const expired = cloudinary.utils.private_download_url(id, '', {
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      resource_type: 'raw',
      type: 'authenticated',
      secure: true,
      expires_at: Math.floor(Date.now() / 1000) - 60,
    });
    assert.ok([401, 403, 404].includes((await fetch(expired)).status));
    console.log(
      'Private licence storage passed: unsigned denied, signed PDF readable, expired link denied.',
    );
  } finally {
    await storage.remove(id);
  }
}
run().catch(() => {
  console.error(
    'Private licence storage check failed. No credentials or signed URLs were logged.',
  );
  process.exitCode = 1;
});
