import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationController } from './notification.controller';
import { ExpoPushClient } from './expo-push.client';
import { PushWorker } from './push.worker';
@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [NotificationController],
  providers: [ExpoPushClient, PushWorker],
})
export class NotificationModule {}
