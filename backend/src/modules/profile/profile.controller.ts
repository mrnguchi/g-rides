import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard, AuthRequest } from '../auth/guards/auth.guard';
import { AuthRateLimitService } from '../auth/auth-rate-limit.service';
import { UpdateOwnerProfileDto, UpdateProfileDto } from './dto/profile.dto';
import { ProfileService } from './profile.service';

@Controller('profile')
@UseGuards(AuthGuard)
export class ProfileController {
  constructor(
    private readonly profile: ProfileService,
    private readonly rate: AuthRateLimitService,
  ) {}

  @Get('me')
  @Header('Cache-Control', 'no-store')
  get(@Req() request: AuthRequest) {
    return this.profile.get(request.principal.userId);
  }

  @Patch('me')
  @Header('Cache-Control', 'no-store')
  update(@Req() request: AuthRequest, @Body() input: UpdateProfileDto) {
    return this.profile.update(request.principal.userId, input);
  }

  @Patch('owner')
  @Header('Cache-Control', 'no-store')
  owner(@Req() request: AuthRequest, @Body() input: UpdateOwnerProfileDto) {
    return this.profile.updateOwner(request.principal.userId, input);
  }

  @Post('photo')
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  async photo(
    @Req() request: AuthRequest,
    @UploadedFile() file?: { buffer: Buffer },
  ) {
    await this.rate.consume(
      `profile-photo:${request.principal.userId}`,
      10,
      3600,
    );
    if (!file?.buffer.length)
      throw new BadRequestException('Choose a photo to upload.');
    return this.profile.photo(request.principal.userId, file.buffer);
  }

  @Delete('photo')
  @Header('Cache-Control', 'no-store')
  async remove(@Req() request: AuthRequest) {
    await this.rate.consume(
      `profile-photo:${request.principal.userId}`,
      10,
      3600,
    );
    return this.profile.photo(request.principal.userId);
  }
}
