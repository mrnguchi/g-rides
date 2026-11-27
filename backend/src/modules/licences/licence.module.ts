import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { LicenceController } from './licence.controller';
import { LicenceService } from './licence.service';
import { LicenceStorageService } from './licence-storage.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [LicenceController],
  providers: [LicenceService, LicenceStorageService],
})
export class LicenceModule {}
