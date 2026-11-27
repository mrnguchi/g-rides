import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthRepository, AuthTransaction } from './auth.repository';
import { AuthCryptoService } from './auth-crypto.service';
import { AuthPrincipal } from './auth.types';

@Injectable()
export class SessionService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly crypto: AuthCryptoService,
  ) {}

  async create(tx: AuthTransaction, userId: string) {
    const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const session = await tx.auth_sessions.create({
      data: { user_id: userId, expires_at: expires },
    });
    await tx.users.update({
      where: { id: userId },
      data: { last_login_at: new Date() },
    });
    return this.tokens(tx, userId, session.id, expires);
  }

  private async tokens(
    tx: AuthTransaction,
    userId: string,
    sessionId: string,
    expires: Date,
  ) {
    const refreshToken = this.crypto.randomToken();
    await tx.refresh_tokens.create({
      data: {
        session_id: sessionId,
        token_hash: this.crypto.hashToken(refreshToken),
        expires_at: expires,
      },
    });
    const accessToken = await this.crypto.sign({
      sub: userId,
      sid: sessionId,
      kind: 'access',
    });
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer' as const,
      expiresIn: 900,
      refreshExpiresAt: expires,
    };
  }

  async refresh(refreshToken: string) {
    const hash = this.crypto.hashToken(refreshToken);
    const original = await this.repo.db.refresh_tokens.findUnique({
      where: { token_hash: hash },
      include: { auth_sessions: true },
    });
    if (!original) throw new UnauthorizedException('Invalid session.');
    const result = await this.repo.transaction(async (tx) => {
      await this.repo.lockUser(tx, original.auth_sessions.user_id);
      const token = await tx.refresh_tokens.findUnique({
        where: { token_hash: hash },
        include: { auth_sessions: { include: { users: true } } },
      });
      if (!token) return null;
      const session = token.auth_sessions;
      if (token.consumed_at || token.revoked_at) {
        await tx.auth_sessions.update({
          where: { id: session.id },
          data: { revoked_at: new Date() },
        });
        return null;
      }
      if (
        session.revoked_at ||
        session.expires_at <= new Date() ||
        token.expires_at <= new Date() ||
        session.users.status !== 'active'
      )
        return null;
      await tx.refresh_tokens.update({
        where: { id: token.id },
        data: { consumed_at: new Date() },
      });
      await tx.auth_sessions.update({
        where: { id: session.id },
        data: { last_seen_at: new Date() },
      });
      return this.tokens(tx, session.user_id, session.id, session.expires_at);
    });
    if (!result) throw new UnauthorizedException('Invalid session.');
    return result;
  }

  async authenticate(token: string): Promise<AuthPrincipal> {
    const claims = await this.crypto.verify(token, 'access');
    const session = await this.repo.db.auth_sessions.findFirst({
      where: {
        id: claims.sid,
        user_id: claims.sub,
        revoked_at: null,
        expires_at: { gt: new Date() },
        users: { status: 'active' },
      },
    });
    if (!session) throw new UnauthorizedException('Invalid session.');
    // Record activity at most once every five minutes, without extending session lifetime.
    if (!session.last_seen_at || session.last_seen_at.getTime() < Date.now() - 300000) {
      await this.repo.db.auth_sessions.updateMany({ where: { id: session.id, revoked_at: null, OR: [{ last_seen_at: null }, { last_seen_at: { lt: new Date(Date.now() - 300000) } }] }, data: { last_seen_at: new Date() } });
    }
    return { userId: session.user_id, sessionId: session.id };
  }

  async logout(principal: AuthPrincipal, all = false): Promise<void> {
    await this.repo.transaction(async (tx) => {
      await this.repo.lockUser(tx, principal.userId);
      await tx.auth_sessions.updateMany({
        where: {
          user_id: principal.userId,
          ...(all ? {} : { id: principal.sessionId }),
          revoked_at: null,
        },
        data: { revoked_at: new Date() },
      });
    });
  }
}
