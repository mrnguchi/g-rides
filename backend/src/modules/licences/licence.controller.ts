import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { AuthGuard, AuthRequest } from '../auth/guards/auth.guard';
import { AuthRateLimitService } from '../auth/auth-rate-limit.service';
import { LicenceService, LicenceUploads } from './licence.service';
import { LICENCE_FILE_LIMIT } from './licence-storage.service';
import { ReviewLicenceDto } from './licence.dto';

@Controller('licences')
@UseGuards(AuthGuard)
export class LicenceController {
  constructor(
    private readonly licences: LicenceService,
    private readonly rate: AuthRateLimitService,
  ) {}

  @Get('me')
  @Header('Cache-Control', 'no-store')
  get(@Req() request: AuthRequest) {
    return this.licences.get(request.principal.userId);
  }

  @Post('me')
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'front', maxCount: 1 },
        { name: 'back', maxCount: 1 },
        { name: 'pdf', maxCount: 1 },
      ],
      { limits: { files: 2, fields: 0, fileSize: LICENCE_FILE_LIMIT } },
    ),
  )
  async submit(
    @Req() request: AuthRequest,
    @UploadedFiles() files: LicenceUploads = {},
  ) {
    await this.rate.consume(
      `licence-submit:${request.principal.userId}`,
      10,
      3600,
    );
    return this.licences.submit(request.principal.userId, files);
  }

  @Get('files/:id/access')
  @Header('Cache-Control', 'no-store')
  async access(
    @Req() request: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.rate.consume(
      `licence-access:${request.principal.userId}`,
      100,
      3600,
    );
    return this.licences.access(request.principal.userId, id);
  }

  @Get('review-queue')
  @Header('Cache-Control', 'no-store')
  queue(@Req() request: AuthRequest) {
    return this.licences.queue(request.principal.userId);
  }

  @Patch(':id/review')
  @Header('Cache-Control', 'no-store')
  review(
    @Req() request: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ReviewLicenceDto,
  ) {
    return this.licences.review(request.principal.userId, id, input);
  }
}
