import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { isValidPhoneNumber } from 'libphonenumber-js/max';
import { AuthRepository } from './auth.repository';
import { AuthCryptoService } from './auth-crypto.service';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { VerificationService } from './verification.service';
import { SessionService } from './session.service';
import { OtpDeliveryService } from './otp-delivery.service';
import {
  LoginDto,
  RegisterDto,
  ResendSignupDto,
  ResetPasswordDto,
  SignupCodeDto,
} from './dto/auth.dto';
import { publicUser } from './auth.types';

@Injectable()
export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly crypto: AuthCryptoService,
    private readonly limits: AuthRateLimitService,
    private readonly verification: VerificationService,
    private readonly sessions: SessionService,
    private readonly delivery: OtpDeliveryService,
  ) {}

  async register(input: RegisterDto) {
    this.delivery.assertAvailable();
    if (!input.email && !input.phone) throw new BadRequestException('Enter an email address or phone number.');
    const channel = input.channel ?? (input.email ? 'email' : 'phone');
    if (!(channel === 'email' ? input.email : input.phone)) throw new BadRequestException('Enter the contact to verify.');
    if (input.phone && !isValidPhoneNumber(input.phone))
      throw new BadRequestException(
        'Enter a valid phone number including its country code.',
      );
    if (input.email) await this.limits.consume(`register-email:${input.email}`, 5, 3600);
    if (input.phone) await this.limits.consume(`register-phone:${input.phone}`, 5, 3600);
    const passwordHash = await this.crypto.hashPassword(input.password);
    const user = await this.repo
      .transaction(async (tx) => {
        return tx.users.create({
          data: {
            full_name: input.fullName,
            email: input.email ?? null,
            phone: input.phone ?? null,
            password_credentials: { create: { password_hash: passwordHash } },
            // Renting is available after verification; specialist workspaces
            // retain their own approval process.
            user_roles: {
              create:
                input.role === 'renter'
                  ? [{ role: 'renter' }]
                  : [{ role: 'renter' }, { role: input.role }],
            },
          },
        });
      })
      .catch((error: unknown) => {
        if (
          typeof error === 'object' &&
          error &&
          'code' in error &&
          error.code === 'P2002'
        )
          throw new ConflictException(
            'Unable to register with these details. Try signing in or recovering your account.',
          );
        throw error;
      });
    // If delivery fails, password login can resume the pending registration.
    const registrationToken = await this.crypto.sign({
      sub: user.id,
      kind: 'registration',
    });
    const challenge = await this.verification.issue(
      user.id,
      channel,
      'signup',
    );
    return { status: 'verification_required', registrationToken, ...challenge };
  }

  async login(input: LoginDto) {
    const identifier = input.identifier.toLowerCase();
    await this.limits.consume(`login:${identifier}`, 10, 900);
    const snapshot = await this.repo.findByIdentifier(identifier);
    const valid = await this.crypto.checkPassword(
      input.password,
      snapshot?.password_credentials?.password_hash,
    );
    if (!snapshot || !valid)
      throw new UnauthorizedException('Invalid login details.');
    const result = await this.repo.transaction(async (tx) => {
      await this.repo.lockUser(tx, snapshot.id);
      const user = await tx.users.findUnique({
        where: { id: snapshot.id },
        include: { password_credentials: true, user_roles: true },
      });
      if (
        !user ||
        user.password_credentials?.password_hash !==
          snapshot.password_credentials?.password_hash ||
        ['suspended', 'closed'].includes(user.status)
      )
        return null;
      if (user.status === 'pending_verification') {
        // A holder of the signup password may extend the pending signup and request a new code.
        await tx.users.update({
          where: { id: user.id },
          data: {
            registration_expires_at: new Date(Date.now() + 24 * 3600 * 1000),
          },
        });
        return {
          status: 'verification_required' as const,
          registrationToken: await this.crypto.sign({
            sub: user.id,
            kind: 'registration',
          }),
        };
      }
      return {
        status: 'authenticated' as const,
        user: publicUser(user),
        ...(await this.sessions.create(tx, user.id)),
      };
    });
    if (!result) throw new UnauthorizedException('Invalid login details.');
    return result;
  }

  async resend(input: ResendSignupDto) {
    const claims = await this.crypto.verify(
      input.registrationToken,
      'registration',
    );
    return this.verification.issue(claims.sub, input.channel, 'signup');
  }

  async verifySignup(input: SignupCodeDto) {
    const claims = await this.crypto.verify(
      input.registrationToken,
      'registration',
    );
    const result = await this.repo.transaction(async (tx) => {
      await this.repo.lockUser(tx, claims.sub);
      const user = await tx.users.findUnique({ where: { id: claims.sub } });
      if (
        !user ||
        user.status !== 'pending_verification' ||
        !user.registration_expires_at ||
        user.registration_expires_at <= new Date()
      )
        return null;
      const challenge = await this.verification.consume(
        tx,
        claims.sub,
        input.challengeId,
        'signup',
        input.code,
      );
      if (!challenge) return null;
      const updated = await tx.users.update({
        where: { id: claims.sub },
        data: {
          status: 'active',
          registration_expires_at: null,
          ...(challenge.channel === 'email'
            ? { email_verified_at: new Date() }
            : { phone_verified_at: new Date() }),
        },
      });
      await tx.user_roles.upsert({
        where: { user_id_role: { user_id: user.id, role: 'renter' } },
        create: {
          user_id: user.id,
          role: 'renter',
          status: 'active',
          granted_at: new Date(),
        },
        update: {},
      });
      await tx.user_roles.updateMany({
        where: { user_id: user.id, role: 'renter', status: 'pending' },
        data: { status: 'active', granted_at: new Date() },
      });
      const roles = await tx.user_roles.findMany({
        where: { user_id: user.id },
      });
      await tx.verification_challenges.updateMany({
        where: { user_id: user.id, purpose: 'signup', consumed_at: null },
        data: { invalidated_at: new Date() },
      });
      return {
        status: 'authenticated',
        user: publicUser({ ...updated, user_roles: roles }),
        ...(await this.sessions.create(tx, user.id)),
      };
    });
    if (!result)
      throw new BadRequestException('Invalid or expired verification code.');
    return result;
  }

  async forgotPassword(rawIdentifier: string) {
    this.delivery.assertAvailable();
    const identifier = rawIdentifier.toLowerCase();
    const result = {
      message: 'If this contact is eligible, a verification code will be sent.',
      challengeId: randomUUID(),
    };
    try {
      await this.limits.consume(`recovery:${identifier}`, 5, 3600);
      const user = await this.repo.findByIdentifier(identifier);
      const channel = identifier.includes('@') ? 'email' : 'phone';
      if (
        !user ||
        user.status !== 'active' ||
        !(channel === 'email' ? user.email_verified_at : user.phone_verified_at)
      )
        return result;
      const challenge = await this.verification.issue(
        user.id,
        channel,
        'password_reset',
      );
      return { ...result, challengeId: challenge.challengeId };
    } catch {
      // Recovery responses do not reveal registration, verification, or delivery state.
      return result;
    }
  }

  async resetPassword(input: ResetPasswordDto) {
    const challenge = await this.repo.db.verification_challenges.findUnique({
      where: { id: input.challengeId },
    });
    const passwordHash = await this.crypto.hashPassword(input.newPassword);
    const success =
      challenge &&
      (await this.repo.transaction(async (tx) => {
        await this.repo.lockUser(tx, challenge.user_id);
        const user = await tx.users.findUnique({
          where: { id: challenge.user_id },
        });
        if (
          !user ||
          user.status !== 'active' ||
          !(challenge.channel === 'email'
            ? user.email_verified_at
            : user.phone_verified_at)
        )
          return false;
        if (
          !(await this.verification.consume(
            tx,
            user.id,
            input.challengeId,
            'password_reset',
            input.code,
          ))
        )
          return false;
        await tx.password_credentials.upsert({
          where: { user_id: user.id },
          create: { user_id: user.id, password_hash: passwordHash },
          update: {
            password_hash: passwordHash,
            password_changed_at: new Date(),
          },
        });
        await tx.auth_sessions.updateMany({
          where: { user_id: user.id, revoked_at: null },
          data: { revoked_at: new Date() },
        });
        await tx.verification_challenges.updateMany({
          where: { user_id: user.id, consumed_at: null },
          data: { invalidated_at: new Date() },
        });
        return true;
      }));
    if (!success)
      throw new BadRequestException('Invalid or expired verification code.');
    return { message: 'Password updated. Sign in with your new password.' };
  }

  async me(userId: string) {
    const user = await this.repo.db.users.findUniqueOrThrow({
      where: { id: userId },
      include: { user_roles: true },
    });
    return publicUser(user);
  }
}
