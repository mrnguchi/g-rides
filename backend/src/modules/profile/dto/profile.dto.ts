import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsObject,
  IsString,
  Length,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const provided = (_: unknown, value: unknown) => value !== undefined;
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class NotificationPreferencesDto {
  @ValidateIf(provided) @IsBoolean() bookings?: boolean;
  @ValidateIf(provided) @IsBoolean() reminders?: boolean;
  @ValidateIf(provided) @IsBoolean() payments?: boolean;
  @ValidateIf(provided) @IsBoolean() services?: boolean;
  @ValidateIf(provided) @IsBoolean() messages?: boolean;
  @ValidateIf(provided) @IsBoolean() vehicleDocuments?: boolean;
}

export class UpdateProfileDto {
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  fullName?: string;

  @ValidateIf(provided) @IsIn(['en', 'fr']) language?: 'en' | 'fr';

  @ValidateIf(provided)
  @IsObject()
  @ValidateNested()
  @Type(() => NotificationPreferencesDto)
  notifications?: NotificationPreferencesDto;
}

export class UpdateOwnerProfileDto {
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  displayName?: string;
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  city?: string;
  @ValidateIf(provided)
  @Transform(trim)
  @IsString()
  @MaxLength(400)
  introduction?: string;
}
