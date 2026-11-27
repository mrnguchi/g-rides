import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { readFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { Environment } from '../../config/environment';
import { AuthCryptoService } from './auth-crypto.service';
import { OtpDeliveryService } from './otp-delivery.service';

describe('Authentication cryptography', () => {
  const config = new ConfigService<Environment, true>({
    AUTH_JWT_SECRET: 'j'.repeat(64),
    AUTH_OTP_SECRET: 'o'.repeat(64),
  });
  const crypto = new AuthCryptoService(config, new JwtService());
  beforeAll(async () => {
    await crypto.onModuleInit();
  });

  it('hashes passwords and rejects a wrong password or missing account', async () => {
    const hash = await crypto.hashPassword('a long test password');
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await crypto.checkPassword('a long test password', hash)).toBe(true);
    expect(await crypto.checkPassword('wrong', hash)).toBe(false);
    expect(await crypto.checkPassword('wrong')).toBe(false);
  });

  it('does not accept a registration token as an access token', async () => {
    const token = await crypto.sign({
      sub: randomUUID(),
      kind: 'registration',
    });
    await expect(crypto.verify(token, 'access')).rejects.toThrow(
      'Invalid or expired token',
    );
  });

  it('rejects a forged signature', async () => {
    const token = await new JwtService().signAsync(
      { sub: randomUUID(), sid: randomUUID(), kind: 'access' },
      {
        secret: 'x'.repeat(64),
        issuer: 'g-rides-api',
        audience: 'g-rides-mobile',
      },
    );
    await expect(crypto.verify(token, 'access')).rejects.toThrow();
  });

  it('rejects expired tokens', async () => {
    const token = await new JwtService().signAsync(
      { sub: randomUUID(), sid: randomUUID(), kind: 'access' },
      {
        secret: 'j'.repeat(64),
        issuer: 'g-rides-api',
        audience: 'g-rides-mobile',
        expiresIn: -1,
      },
    );
    await expect(crypto.verify(token, 'access')).rejects.toThrow();
  });

  it('binds code digests to their challenge and purpose', () => {
    const digest = crypto.digest('challenge:signup:123456');
    expect(
      crypto.matches(digest, crypto.digest('challenge:signup:123456')),
    ).toBe(true);
    expect(
      crypto.matches(digest, crypto.digest('challenge:password_reset:123456')),
    ).toBe(false);
    expect(crypto.matches('', digest)).toBe(false);
  });

  it('blocks local delivery in production', () => {
    const delivery = new OtpDeliveryService(
      new ConfigService<Environment, true>({
        NODE_ENV: 'production',
        AUTH_DELIVERY_MODE: 'local',
      }),
    );
    expect(() => delivery.assertAvailable()).toThrow(
      'Verification delivery is not configured',
    );
  });

  it('writes development codes only to the local outbox', async () => {
    const delivery = new OtpDeliveryService(
      new ConfigService<Environment, true>({
        NODE_ENV: 'test',
        AUTH_DELIVERY_MODE: 'local',
      }),
    );
    const challengeId = randomUUID();
    const path = join(
      process.cwd(),
      '.local',
      'otp-outbox',
      `${challengeId}.json`,
    );
    try {
      await delivery.send({
        challengeId,
        channel: 'email',
        destination: 'test@example.invalid',
        code: '123456',
        expiresAt: new Date(),
      });
      const content = await readFile(path, 'utf8');
      expect(content).toContain('local-development-only');
      expect(content).toContain(challengeId);
    } finally {
      await unlink(path).catch(() => undefined);
    }
  });
});
