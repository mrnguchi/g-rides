import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryService } from './cloudinary.service';
import { UpdateProfileDto } from './dto/profile.dto';
import { Environment } from '../../config/environment';

describe('profile validation', () => {
  it.each([
    { fullName: ' ' },
    { fullName: null },
    { language: 'de' },
    { notifications: { messages: 'yes' } },
    { email: 'replacement@example.com' },
    { photoUrl: 'https://untrusted.test/photo' },
    { notifications: { unknown: true } },
  ])('rejects unsafe profile update %j', async (input) => {
    expect(
      (
        await validate(plainToInstance(UpdateProfileDto, input), {
          whitelist: true,
          forbidNonWhitelisted: true,
        })
      ).length,
    ).toBeGreaterThan(0);
  });
  it('trims names and permits partial notification preferences', async () => {
    const input = plainToInstance(UpdateProfileDto, {
      fullName: '  Alex M  ',
      notifications: { messages: false },
      language: 'fr',
    });
    expect(
      await validate(input, { whitelist: true, forbidNonWhitelisted: true }),
    ).toHaveLength(0);
    expect(input.fullName).toBe('Alex M');
  });
});

describe('profile image processing', () => {
  const config = new ConfigService<Environment, true>({
    CLOUDINARY_CLOUD_NAME: 'test',
    CLOUDINARY_API_KEY: 'test',
    CLOUDINARY_API_SECRET: 'test',
  });
  it('rejects a non-image before contacting Cloudinary', async () => {
    const upload = jest.spyOn(cloudinary.uploader, 'upload_stream');
    await expect(
      new CloudinaryService(config).uploadAvatar(
        'fixture',
        Buffer.from('<script>bad</script>'),
      ),
    ).rejects.toThrow('valid JPEG');
    expect(upload).not.toHaveBeenCalled();
  });
  it('decodes, resizes and re-encodes the uploaded image', async () => {
    let bytes: Buffer | undefined;
    jest.spyOn(cloudinary.uploader, 'upload_stream').mockImplementation(((
      options: { public_id: string },
      callback: (error: unknown, result: unknown) => void,
    ) => ({
      end(buffer: Buffer) {
        bytes = buffer;
        callback(null, {
          secure_url: 'https://res.cloudinary.com/test/photo.jpg',
          public_id: options.public_id,
        });
      },
    })) as never);
    const image = await sharp({
      create: { width: 900, height: 1000, channels: 3, background: '#3355cc' },
    })
      .png()
      .toBuffer();
    const result = await new CloudinaryService(config).uploadAvatar(
      'fixture',
      image,
    );
    expect(result.publicId).toMatch(/^grides\/profiles\/fixture\//);
    const metadata = await sharp(bytes).metadata();
    expect(metadata).toMatchObject({ width: 768, height: 768, format: 'jpeg' });
    expect(metadata.exif).toBeUndefined();
  });
  it('does not expose configuration details when uploads are unavailable', async () => {
    await expect(
      new CloudinaryService(new ConfigService({})).uploadAvatar(
        'fixture',
        Buffer.alloc(0),
      ),
    ).rejects.toThrow('temporarily unavailable');
  });
});
