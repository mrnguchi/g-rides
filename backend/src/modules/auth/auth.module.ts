import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DatabaseModule } from '../../database/database.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthRepository } from './auth.repository';
import { AuthCryptoService } from './auth-crypto.service';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { OtpDeliveryService } from './otp-delivery.service';
import { SessionService } from './session.service';
import { VerificationService } from './verification.service';
import { AuthGuard } from './guards/auth.guard';
import { AuthRateGuard } from './guards/auth-rate.guard';
import { SecurityController } from './security.controller';
import { SecurityService } from './security.service';

@Module({
  imports: [DatabaseModule, JwtModule.register({})],
  controllers: [AuthController, SecurityController],
  providers: [
    AuthService,
    SecurityService,
    AuthRepository,
    AuthCryptoService,
    AuthRateLimitService,
    OtpDeliveryService,
    SessionService,
    VerificationService,
    AuthGuard,
    AuthRateGuard,
  ],
  exports: [AuthGuard, SessionService, AuthRateLimitService],
})
export class AuthModule {}
