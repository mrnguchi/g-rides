import {
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import * as argon2 from 'argon2';
import { Environment } from '../../config/environment';

export type TokenClaims = {
  sub: string;
  kind: 'access' | 'registration';
  sid?: string;
};

@Injectable()
export class AuthCryptoService implements OnModuleInit {
  private dummyHash = '';
  constructor(
    private readonly config: ConfigService<Environment, true>,
    private readonly jwt: JwtService,
  ) {}

  async onModuleInit(): Promise<void> {
    // Unknown accounts still pay the password-verification cost.
    this.dummyHash = await this.hashPassword(randomBytes(32).toString('hex'));
  }

  hashPassword(password: string): Promise<string> {
    return argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  async checkPassword(password: string, hash?: string): Promise<boolean> {
    const valid = await argon2
      .verify(hash ?? this.dummyHash, password)
      .catch(() => false);
    return Boolean(hash) && valid;
  }

  sign(claims: TokenClaims): Promise<string> {
    return this.jwt.signAsync(claims, {
      secret: this.config.get('AUTH_JWT_SECRET', { infer: true }),
      algorithm: 'HS256',
      issuer: 'g-rides-api',
      audience: 'g-rides-mobile',
      expiresIn: claims.kind === 'access' ? '15m' : '30m',
    });
  }

  async verify(token: string, kind: TokenClaims['kind']): Promise<TokenClaims> {
    try {
      const claims = await this.jwt.verifyAsync<TokenClaims>(token, {
        secret: this.config.get('AUTH_JWT_SECRET', { infer: true }),
        algorithms: ['HS256'],
        issuer: 'g-rides-api',
        audience: 'g-rides-mobile',
      });
      const uuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (
        claims.kind !== kind ||
        !uuid.test(claims.sub) ||
        (kind === 'access' && (!claims.sid || !uuid.test(claims.sid)))
      )
        throw new Error();
      return claims;
    } catch {
      throw new UnauthorizedException('Invalid or expired token.');
    }
  }

  randomToken(): string {
    return randomBytes(32).toString('base64url');
  }
  hashToken(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
  code(): string {
    return randomInt(0, 1000000).toString().padStart(6, '0');
  }
  digest(value: string): string {
    return createHmac(
      'sha256',
      this.config.get('AUTH_OTP_SECRET', { infer: true }),
    )
      .update(value)
      .digest('hex');
  }
  matches(actual: string, expected: string): boolean {
    const a = Buffer.from(actual, 'hex');
    const b = Buffer.from(expected, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
