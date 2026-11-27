import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuthCryptoService } from './auth-crypto.service';

@Injectable()
export class AuthRateLimitService {
  constructor(
    private readonly db: PrismaService,
    private readonly crypto: AuthCryptoService,
  ) {}

  async consume(key: string, limit: number, seconds: number): Promise<void> {
    const hash = this.crypto.digest(`rate:${key}`);
    const rows = await this.db.$queryRaw<{ attempts: number }[]>`
      INSERT INTO auth_rate_limits (key_hash, window_started_at, attempts, expires_at)
      VALUES (${hash}, CURRENT_TIMESTAMP, 1, CURRENT_TIMESTAMP + ${seconds} * INTERVAL '1 second')
      ON CONFLICT (key_hash) DO UPDATE SET
        attempts = CASE WHEN auth_rate_limits.expires_at <= CURRENT_TIMESTAMP THEN 1 ELSE auth_rate_limits.attempts + 1 END,
        window_started_at = CASE WHEN auth_rate_limits.expires_at <= CURRENT_TIMESTAMP THEN CURRENT_TIMESTAMP ELSE auth_rate_limits.window_started_at END,
        expires_at = CASE WHEN auth_rate_limits.expires_at <= CURRENT_TIMESTAMP THEN CURRENT_TIMESTAMP + ${seconds} * INTERVAL '1 second' ELSE auth_rate_limits.expires_at END
      RETURNING attempts
    `;
    if (!rows[0] || rows[0].attempts > limit)
      throw new HttpException(
        'Too many attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
  }
}
