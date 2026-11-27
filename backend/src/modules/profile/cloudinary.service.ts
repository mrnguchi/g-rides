import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import sharp from 'sharp';
import { Environment } from '../../config/environment';

@Injectable()
export class CloudinaryService {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  private options() {
    const cloud_name = this.config.get('CLOUDINARY_CLOUD_NAME', {
      infer: true,
    });
    const api_key = this.config.get('CLOUDINARY_API_KEY', { infer: true });
    const api_secret = this.config.get('CLOUDINARY_API_SECRET', {
      infer: true,
    });
    if (!cloud_name || !api_key || !api_secret) {
      throw new ServiceUnavailableException(
        'Photo uploads are temporarily unavailable. Please try again later.',
      );
    }
    return { cloud_name, api_key, api_secret, secure: true, timeout: 20000 };
  }

  async uploadAvatar(userId: string, buffer: Buffer) {
    const options = this.options();
    let image: Buffer;
    try {
      const source = sharp(buffer, {
        limitInputPixels: 25_000_000,
        failOn: 'warning',
      });
      const metadata = await source.metadata();
      if (
        !['jpeg', 'png', 'webp'].includes(metadata.format ?? '') ||
        (metadata.pages ?? 1) > 1
      )
        throw new Error();
      // Decode the image instead of trusting its extension; re-encoding also strips GPS metadata.
      image = await source
        .rotate()
        .resize(768, 768, { fit: 'cover' })
        .jpeg({ quality: 85 })
        .toBuffer();
    } catch {
      throw new BadRequestException(
        'Choose a valid JPEG, PNG or WebP photo up to 5 MB.',
      );
    }
    const publicId = `grides/profiles/${userId}/${randomUUID()}`;
    try {
      const result = await new Promise<UploadApiResponse>((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(
            {
              ...options,
              public_id: publicId,
              resource_type: 'image',
              overwrite: false,
            },
            (error, uploaded) => {
              if (error || !uploaded) reject(new Error('Upload failed'));
              else resolve(uploaded);
            },
          )
          .end(image);
      });
      return { url: result.secure_url, publicId: result.public_id };
    } catch {
      throw new ServiceUnavailableException(
        'Your photo could not be uploaded. Please try again.',
      );
    }
  }

  async remove(publicId: string) {
    if (!publicId.startsWith('grides/profiles/'))
      throw new Error('Unexpected media namespace');
    const result: unknown = await cloudinary.uploader.destroy(publicId, {
      ...this.options(),
      resource_type: 'image',
      invalidate: true,
    });
    if (
      !result ||
      typeof result !== 'object' ||
      !('result' in result) ||
      !['ok', 'not found'].includes(String(result.result))
    )
      throw new Error('Photo cleanup failed');
  }
}
