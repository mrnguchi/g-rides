import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  ValidateIf,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;
const email = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class RegisterDto {
  @Transform(trim) @IsString() @Length(1, 120) fullName!: string;
  @Transform(email) @ValidateIf((_, value) => value !== undefined) @IsEmail() @MaxLength(254) email?: string;
  @Transform(trim) @ValidateIf((_, value) => value !== undefined) @IsString() @Matches(/^\+[1-9][0-9]{1,14}$/) phone?: string;
  @IsString() @Length(8, 128) password!: string;
  @IsIn(['renter', 'owner', 'driver']) role!: 'renter' | 'owner' | 'driver';
  @ValidateIf((_, value) => value !== undefined) @IsIn(['email', 'phone']) channel?: 'email' | 'phone';
}

export class LoginDto {
  @Transform(trim) @IsString() @Length(3, 254) identifier!: string;
  @IsString() @MinLength(1) @MaxLength(128) password!: string;
}

export class SignupCodeDto {
  @IsString() @Length(20, 2048) registrationToken!: string;
  @IsUUID() challengeId!: string;
  @IsString() @Matches(/^\d{6}$/) code!: string;
}

export class ResendSignupDto {
  @IsString() @Length(20, 2048) registrationToken!: string;
  @IsIn(['email', 'phone']) channel!: 'email' | 'phone';
}

export class RefreshDto {
  @IsString() @Matches(/^[A-Za-z0-9_-]{43}$/) refreshToken!: string;
}

export class ForgotPasswordDto {
  @Transform(trim) @IsString() @Length(3, 254) identifier!: string;
}

export class ResetPasswordDto {
  @IsUUID() challengeId!: string;
  @IsString() @Matches(/^\d{6}$/) code!: string;
  @IsString() @Length(8, 128) newPassword!: string;
}
