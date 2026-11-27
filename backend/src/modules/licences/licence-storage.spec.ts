import { ConfigService } from '@nestjs/config';
import { PDFDocument, PDFName } from 'pdf-lib';
import sharp from 'sharp';
import { Environment } from '../../config/environment';
import { LicenceStorageService } from './licence-storage.service';

describe('Licence document validation', () => {
  const service = new LicenceStorageService(
    new ConfigService<Environment, true>(),
  );
  it('accepts a normal PDF and rejects a disguised file', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    expect(
      (await service.prepare(Buffer.from(await pdf.save()), true)).mime,
    ).toBe('application/pdf');
    await expect(
      service.prepare(Buffer.from('not a PDF'), true),
    ).rejects.toThrow('readable');
  });
  it('rejects PDFs with too many pages', async () => {
    const pdf = await PDFDocument.create();
    for (let i = 0; i < 5; i++) pdf.addPage();
    await expect(
      service.prepare(Buffer.from(await pdf.save()), true),
    ).rejects.toThrow('1–4 pages');
  });
  it('rejects active content, including actions in nested dictionaries', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    pdf.catalog.set(
      PDFName.of('Custom'),
      pdf.context.obj({ Nested: { S: PDFName.of('JavaScript') } }),
    );
    await expect(
      service.prepare(Buffer.from(await pdf.save()), true),
    ).rejects.toThrow('interactive content');
  });
  it('rejects forms', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    pdf.getForm().createTextField('text');
    await expect(
      service.prepare(Buffer.from(await pdf.save()), true),
    ).rejects.toThrow('interactive content');
  });
  it('preserves the whole photo and strips location metadata', async () => {
    const photo = await sharp({
      create: { width: 600, height: 300, channels: 3, background: '#ffffff' },
    })
      .withMetadata()
      .png()
      .toBuffer();
    const prepared = await service.prepare(photo, false);
    const meta = await sharp(prepared.buffer).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.width).toBe(600);
    expect(meta.height).toBe(300);
    expect(meta.exif).toBeUndefined();
  });
  it('rejects oversized and non-image content', async () => {
    await expect(
      service.prepare(Buffer.alloc(10 * 1024 * 1024 + 1), false),
    ).rejects.toThrow('10 MB');
    await expect(
      service.prepare(Buffer.from('<svg></svg>'), false),
    ).rejects.toThrow('valid JPEG');
  });
});
