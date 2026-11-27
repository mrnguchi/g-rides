import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  verification_channel,
  verification_purpose,
} from '../../generated/prisma/client';
import { AuthRepository, AuthTransaction } from './auth.repository';
import { AuthCryptoService } from './auth-crypto.service';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { OtpDeliveryService } from './otp-delivery.service';

@Injectable()
export class VerificationService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly crypto: AuthCryptoService,
    private readonly limits: AuthRateLimitService,
    private readonly delivery: OtpDeliveryService,
  ) {}

  async issue(
    userId: string,
    channel: verification_channel,
    purpose: verification_purpose,
  ) {
    this.delivery.assertAvailable();
    await this.limits.consume(`otp-cooldown:${userId}`, 1, 60);
    await this.limits.consume(`otp-hour:${userId}`, 5, 3600);
    const id = randomUUID();
    const code = this.crypto.code();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const challenge = await this.repo.transaction(async (tx) => {
      await this.repo.lockUser(tx, userId);
      const user = await tx.users.findUniqueOrThrow({ where: { id: userId } });
      if (
        purpose === 'signup' &&
        (user.status !== 'pending_verification' ||
          !user.registration_expires_at ||
          user.registration_expires_at <= new Date())
      )
        throw new BadRequestException(
          'Registration has expired or is already complete.',
        );
      if (
        purpose === 'password_reset' &&
        (user.status !== 'active' ||
          !(channel === 'email'
            ? user.email_verified_at
            : user.phone_verified_at))
      )
        throw new BadRequestException('Verification is unavailable.');
      const destination = channel === 'email' ? user.email : user.phone;
      if (!destination) throw new BadRequestException('Add this contact to your profile before verifying it.');
      if (purpose === 'verify_contact' && (user.status !== 'active' || (channel === 'email' ? user.email_verified_at : user.phone_verified_at))) {
        throw new BadRequestException('This contact is already verified or verification is unavailable.');
      }
      await tx.verification_challenges.updateMany({
        where: {
          user_id: userId,
          purpose,
          consumed_at: null,
          invalidated_at: null,
        },
        data: { invalidated_at: new Date() },
      });
      return tx.verification_challenges.create({
        data: {
          id,
          user_id: userId,
          channel,
          purpose,
          destination,
          code_digest: this.crypto.digest(
            JSON.stringify([id, destination, purpose, code]),
          ),
          digest_key_id: 'v1',
          expires_at: expiresAt,
        },
      });
    });
    try {
      await this.delivery.send({
        challengeId: id,
        channel,
        destination: challenge.destination,
        code,
        expiresAt,
      });
      await this.repo.db.verification_challenges.update({
        where: { id },
        data: { sent_at: new Date() },
      });
    } catch {
      await this.repo.db.verification_challenges.update({
        where: { id },
        data: { invalidated_at: new Date() },
      });
      throw new ServiceUnavailableException(
        'Unable to deliver a verification code. Please try again later.',
      );
    }
    return { challengeId: id, channel, expiresAt, resendAfterSeconds: 60 };
  }

  async consume(
    tx: AuthTransaction,
    userId: string,
    challengeId: string,
    purpose: verification_purpose,
    code: string,
  ) {
    const challenge = await tx.verification_challenges.findUnique({
      where: { id: challengeId },
    });
    const user = await tx.users.findUnique({ where: { id: userId } });
    if (
      !challenge ||
      !user ||
      challenge.user_id !== userId ||
      challenge.purpose !== purpose ||
      challenge.digest_key_id !== 'v1' ||
      !challenge.sent_at ||
      challenge.consumed_at ||
      challenge.invalidated_at ||
      challenge.expires_at <= new Date() ||
      challenge.attempt_count >= challenge.max_attempts
    )
      return null;
    if (
      challenge.destination !==
      (challenge.channel === 'email' ? user.email : user.phone)
    )
      return null;
    // Return failed results instead of throwing: the attempt increment must commit.
    await tx.verification_challenges.update({
      where: { id: challengeId },
      data: { attempt_count: { increment: 1 } },
    });
    const digest = this.crypto.digest(
      JSON.stringify([challenge.id, challenge.destination, purpose, code]),
    );
    if (!this.crypto.matches(digest, challenge.code_digest)) return null;
    await tx.verification_challenges.update({
      where: { id: challengeId },
      data: { consumed_at: new Date() },
    });
    return challenge;
  }
}
