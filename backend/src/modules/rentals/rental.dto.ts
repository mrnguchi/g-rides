import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class HandoverPointDto {
  @IsString() @MinLength(1) @MaxLength(200) address!: string;
  @IsNumber() @Min(-90) @Max(90) latitude!: number;
  @IsNumber() @Min(-180) @Max(180) longitude!: number;
}

export class HandoverActionDto {
  @IsIn(['handover', 'return', 'report']) action!: 'handover' | 'return' | 'report';
  @IsOptional() @IsString() @MaxLength(1000) problem?: string;
}

export class ListingDto extends HandoverPointDto {
  @IsOptional() @IsString() @MaxLength(150) catalogModelId?: string;
  @IsOptional() @IsInt() modelYear?: number;
  @IsString() @MinLength(1) @MaxLength(100) title!: string;
  @IsInt() @Min(1) @Max(10000000) dailyRate!: number;
  @IsInt() @Min(0) @Max(10000000) deposit!: number;
  @IsOptional() @IsInt() @Min(0) @Max(10000000) deliveryFee?: number;
  @IsOptional() @IsInt() @Min(0) @Max(10000000) chauffeurDailyFee?: number;
  @IsOptional() @IsObject() specs?: Record<string, unknown>;
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1000)
  imageUrl?: string;
  @IsIn(['draft', 'published', 'unavailable']) status!:
    'draft' | 'published' | 'unavailable';
}

export class RequestRentalDto {
  @IsUUID('4') listingId!: string;
  @IsUUID('4') idempotencyKey!: string;
  @IsISO8601({ strict: true }) startsAt!: string;
  @IsISO8601({ strict: true }) endsAt!: string;
  @IsIn(['selfDrive', 'chauffeur']) drivingOption!: 'selfDrive' | 'chauffeur';
  @IsIn(['pickup', 'delivery']) fulfillment!: 'pickup' | 'delivery';
  @IsOptional()
  @ValidateNested()
  @Type(() => HandoverPointDto)
  handover?: HandoverPointDto;
  @IsOptional() @IsString() @MaxLength(300) message?: string;
}

export class RentalDecisionDto {
  @IsIn(['accept', 'decline']) decision!: 'accept' | 'decline';
}

export class PageDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100000) offset = 0;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit = 20;
}
