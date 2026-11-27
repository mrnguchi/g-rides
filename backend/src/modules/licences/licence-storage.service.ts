import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFObject,
  PDFRawStream,
} from 'pdf-lib';
import { Environment } from '../../config/environment';

export const LICENCE_FILE_LIMIT = 10 * 1024 * 1024;

@Injectable()
export class LicenceStorageService {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  private options() {
    const cloud_name = this.config.get('CLOUDINARY_CLOUD_NAME', {
      infer: true,
    });
    const api_key = this.config.get('CLOUDINARY_API_KEY', { infer: true });
    const api_secret = this.config.get('CLOUDINARY_API_SECRET', {
      infer: true,
    });
    if (!cloud_name || !api_key || !api_secret)
      throw new ServiceUnavailableException(
        'Document uploads are unavailable.',
      );
    return { cloud_name, api_key, api_secret, secure: true, timeout: 20000 };
  }

  async prepare(buffer: Buffer, pdf: boolean, title = 'Driving licence') {
    if (!buffer.length || buffer.length > LICENCE_FILE_LIMIT)
      throw new BadRequestException('Choose a file up to 10 MB.');
    try {
      if (pdf) {
        if (buffer.subarray(0, 5).toString() !== '%PDF-') throw new Error();
        const document = await PDFDocument.load(buffer, {
          throwOnInvalidObject: true,
        });
        if (document.getPageCount() < 1 || document.getPageCount() > 4)
          throw new Error();
        // Licence PDFs should be flat documents, without scripts, attachments or forms.
        const blocked = new Set([
          'JavaScript',
          'JS',
          'OpenAction',
          'AA',
          'Launch',
          'EmbeddedFiles',
          'EmbeddedFile',
          'RichMedia',
          'AcroForm',
          'XFA',
          'SubmitForm',
          'ImportData',
        ]);
        const inspect = (object: PDFObject, depth = 0) => {
          if (depth > 30) throw new Error();
          if (object instanceof PDFName && blocked.has(object.decodeText()))
            throw new Error();
          if (object instanceof PDFDict) {
            for (const [key, value] of object.entries()) {
              if (blocked.has(key.decodeText())) throw new Error();
              inspect(value, depth + 1);
            }
          } else if (object instanceof PDFArray) {
            for (const value of object.asArray()) inspect(value, depth + 1);
          } else if (object instanceof PDFRawStream)
            inspect(object.dict, depth + 1);
        };
        for (const [, object] of document.context.enumerateIndirectObjects())
          inspect(object);
        document.setAuthor('');
        document.setCreator('');
        document.setProducer('');
        document.setTitle(title);
        const bytes = Buffer.from(await document.save());
        if (bytes.length > LICENCE_FILE_LIMIT) throw new Error();
        return { buffer: bytes, mime: 'application/pdf', extension: 'pdf' };
      }
      const source = sharp(buffer, {
        limitInputPixels: 25_000_000,
        failOn: 'warning',
      });
      const meta = await source.metadata();
      if (
        !['jpeg', 'png', 'webp'].includes(meta.format ?? '') ||
        (meta.pages ?? 1) > 1
      )
        throw new Error();
      // Keep the whole licence legible; unlike an avatar, this must never be cropped.
      const bytes = await source
        .rotate()
        .resize(2400, 2400, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 90 })
        .toBuffer();
      return { buffer: bytes, mime: 'image/jpeg', extension: 'jpg' };
    } catch {
      throw new BadRequestException(
        pdf
          ? 'Choose a readable, unencrypted PDF with 1–4 pages and no interactive content.'
          : 'Choose a valid JPEG, PNG or WebP photo.',
      );
    }
  }

  async upload(publicId: string, buffer: Buffer) {
    try {
      await new Promise<void>((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            {
              ...this.options(),
              public_id: publicId,
              resource_type: 'raw',
              type: 'authenticated',
              overwrite: false,
            },
            (error, result) =>
              error || !result ? reject(new Error('Upload failed')) : resolve(),
          )
          .end(buffer);
      });
    } catch {
      throw new ServiceUnavailableException(
        'Your document could not be uploaded. Please try again.',
      );
    }
  }

  accessUrl(publicId: string) {
    // These links expire quickly and are only issued after checking document ownership.
    return cloudinary.utils.private_download_url(publicId, '', {
      ...this.options(),
      resource_type: 'raw',
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + 120,
      attachment: false,
    });
  }

  async remove(publicId: string) {
    if (!publicId.startsWith('grides/licences/'))
      throw new Error('Unexpected document namespace');
    const result: unknown = await cloudinary.uploader.destroy(publicId, {
      ...this.options(),
      resource_type: 'raw',
      type: 'authenticated',
      invalidate: true,
    });
    if (
      !result ||
      typeof result !== 'object' ||
      !('result' in result) ||
      !['ok', 'not found'].includes(String(result.result))
    )
      throw new Error('Document cleanup failed');
  }
}
