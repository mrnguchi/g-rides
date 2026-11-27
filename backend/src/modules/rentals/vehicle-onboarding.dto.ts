import { Type } from 'class-transformer';
import { HandoverPointDto } from './rental.dto';
import { ValidateNested, IsDefined, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export class VehicleDetailsDto {
  @IsInt() @Min(1) @Max(10000000) dailyRate!: number;
  @IsDefined() @ValidateNested() @Type(() => HandoverPointDto) pickup!: HandoverPointDto;
  @IsString() @MaxLength(150) catalogModelId!: string;
  @IsInt() modelYear!: number;
  @IsString() @MinLength(2) @MaxLength(30) registration!: string;
  @IsIn(['Sedan', 'SUV', 'Hatchback', 'Coupe', 'Convertible', 'Pickup', 'Van', 'Other']) category!: string;
  @IsOptional() @IsInt() @Min(0) @Max(10000000) mileageKm?: number;
  @IsObject() specs!: Record<string, unknown>;
  @IsInt() @Min(1) @Max(10) photoCount!: number;
}
export class CreateVehicleDto extends VehicleDetailsDto {
  @IsUUID('4') idempotencyKey!: string;
}
