import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthRepository, AuthTransaction } from './auth.repository';
import { AuthCryptoService } from './auth-crypto.service';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { VerificationService } from './verification.service';
import { AuthPrincipal } from './auth.types';
import { ChangePasswordDto, VerifyContactDto } from './dto/security.dto';

@Injectable()
export class SecurityService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly crypto: AuthCryptoService,
    private readonly rate: AuthRateLimitService,
    private readonly verification: VerificationService,
  ) {}

  private async requireSession(tx: AuthTransaction, principal: AuthPrincipal) {
    if (
      !(await tx.auth_sessions.findFirst({
        where: {
          id: principal.sessionId,
          user_id: principal.userId,
          revoked_at: null,
          expires_at: { gt: new Date() },
          users: { status: 'active' },
        },
      }))
    )
      throw new UnauthorizedException('Please sign in again.');
  }

  async changePassword(principal: AuthPrincipal, input: ChangePasswordDto) {
    await this.rate.consume(`change-password:${principal.userId}`, 5, 900);
    const snapshot = await this.repo.db.password_credentials.findUnique({
      where: { user_id: principal.userId },
    });
    if (
      !snapshot ||
      !(await this.crypto.checkPassword(
        input.currentPassword,
        snapshot.password_hash,
      ))
    )
      throw new BadRequestException('Your current password is incorrect.');
    if (input.currentPassword === input.newPassword)
      throw new BadRequestException('Choose a different new password.');
    const hash = await this.crypto.hashPassword(input.newPassword);
    await this.repo.transaction(async (tx) => {
      await this.repo.lockUser(tx, principal.userId);
      await this.requireSession(tx, principal);
      const credential = await tx.password_credentials.findUnique({
        where: { user_id: principal.userId },
      });
      if (credential?.password_hash !== snapshot.password_hash)
        throw new ConflictException('Your password changed. Please try again.');
      await tx.password_credentials.update({
        where: { user_id: principal.userId },
        data: { password_hash: hash, password_changed_at: new Date() },
      });
      await tx.auth_sessions.updateMany({
        where: {
          user_id: principal.userId,
          id: { not: principal.sessionId },
          revoked_at: null,
        },
        data: { revoked_at: new Date() },
      });
      // An outstanding recovery code must not undo a password change.
      await tx.verification_challenges.updateMany({
        where: {
          user_id: principal.userId,
          purpose: 'password_reset',
          consumed_at: null,
          invalidated_at: null,
        },
        data: { invalidated_at: new Date() },
      });
    });
    return { message: 'Password changed. Other devices have been signed out.' };
  }

  async sessions(principal: AuthPrincipal) {
    const rows = await this.repo.db.auth_sessions.findMany({
      where: {
        user_id: principal.userId,
        revoked_at: null,
        expires_at: { gt: new Date() },
      },
      orderBy: { created_at: 'desc' },
      select: { id: true, created_at: true, last_seen_at: true },
    });
    return {
      sessions: rows.map((row) => ({
        id: row.id,
        current: row.id === principal.sessionId,
        signedInAt: row.created_at,
        lastActiveAt: row.last_seen_at,
      })),
    };
  }

  async revoke(principal: AuthPrincipal, id?: string) {
    if (id === principal.sessionId)
      throw new BadRequestException('Use Log out to sign out of this device.');
    await this.repo.transaction(async (tx) => {
      await this.repo.lockUser(tx, principal.userId);
      await this.requireSession(tx, principal);
      if (
        id &&
        !(await tx.auth_sessions.findFirst({
          where: { id, user_id: principal.userId },
        }))
      )
        throw new NotFoundException('Session not found.');
      await tx.auth_sessions.updateMany({
        where: {
          user_id: principal.userId,
          id: id ?? { not: principal.sessionId },
          revoked_at: null,
        },
        data: { revoked_at: new Date() },
      });
    });
    return { message: id ? 'Device signed out.' : 'Other devices signed out.' };
  }

  async requestContact(principal: AuthPrincipal, channel: 'email' | 'phone') {
    await this.rate.consume(`contact-request:${principal.userId}`, 10, 3600);
    return this.verification.issue(principal.userId, channel, 'verify_contact');
  }

  async verifyContact(principal: AuthPrincipal, input: VerifyContactDto) {
    await this.rate.consume(`contact-verify:${principal.userId}`, 20, 900);
    const success = await this.repo.transaction(async (tx) => {
      await this.repo.lockUser(tx, principal.userId);
      await this.requireSession(tx, principal);
      const challenge = await this.verification.consume(
        tx,
        principal.userId,
        input.challengeId,
        'verify_contact',
        input.code,
      );
      if (!challenge) return false;
      await tx.users.update({
        where: { id: principal.userId },
        data:
          challenge.channel === 'email'
            ? { email_verified_at: new Date() }
            : { phone_verified_at: new Date() },
      });
      return true;
    });
    if (!success)
      throw new BadRequestException('Invalid or expired verification code.');
    return { message: 'Contact verified.' };
  }
}
