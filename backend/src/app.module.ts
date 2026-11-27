import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { validateEnvironment } from './config/environment';
import { HealthModule } from './modules/health/health.module';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { ProfileModule } from './modules/profile/profile.module';
import { LicenceModule } from './modules/licences/licence.module';
import { PaymentModule } from './modules/payments/payment.module';
import { RentalModule } from './modules/rentals/rental.module';
import { NotificationModule } from './modules/notifications/notification.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      skipProcessEnv: true,
      validate: validateEnvironment,
      ignoreEnvFile: ['production', 'test'].includes(
        process.env.NODE_ENV ?? '',
      ),
    }),
    HealthModule,
    DatabaseModule,
    AuthModule,
    ProfileModule,
    LicenceModule,
    PaymentModule,
    RentalModule,
    NotificationModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: HttpExceptionFilter }],
})
export class AppModule {}
