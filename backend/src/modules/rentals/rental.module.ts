import { RentalConversationsController } from './rental-conversations.controller';
import { RentalChatController } from './rental-chat.controller';
import { Module } from '@nestjs/common';
import { HandoverService } from './handover.service';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { ListingService } from './listing.service';
import { RentalService } from './rental.service';
import { RentalController } from './rental.controller';
import { RentalExpiryWorker } from './rental-expiry.worker';
import { VehicleOnboardingService } from './vehicle-onboarding.service';
import { VehicleOnboardingController } from './vehicle-onboarding.controller';
import { VehicleStorageService } from './vehicle-storage.service';
import { LicenceStorageService } from '../licences/licence-storage.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  providers: [HandoverService, ListingService, RentalService, RentalExpiryWorker, VehicleOnboardingService, VehicleStorageService, LicenceStorageService],
  controllers: [RentalConversationsController, RentalChatController, RentalController, VehicleOnboardingController],
  exports: [RentalService],
})
export class RentalModule {}
