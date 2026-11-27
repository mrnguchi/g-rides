import { IsIn, IsString, IsUUID, Length, Matches } from 'class-validator';

export class ChangePasswordDto {
  @IsString() @Length(1, 128) currentPassword!: string;
  @IsString() @Length(8, 128) newPassword!: string;
}

export class ContactVerificationDto {
  @IsIn(['email', 'phone']) channel!: 'email' | 'phone';
}

export class VerifyContactDto {
  @IsUUID() challengeId!: string;
  @IsString() @Matches(/^\d{6}$/) code!: string;
}
