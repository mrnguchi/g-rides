import { BadRequestException, Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard, AuthRequest } from '../auth/guards/auth.guard';
import { AuthRateLimitService } from '../auth/auth-rate-limit.service';
import { VehicleOnboardingService } from './vehicle-onboarding.service';
import { CreateVehicleDto, VehicleDetailsDto } from './vehicle-onboarding.dto';
import { PageDto } from './rental.dto';

@Controller('rentals/owner/vehicles')
@UseGuards(AuthGuard)
export class VehicleOnboardingController {
  constructor(private readonly vehicles: VehicleOnboardingService, private readonly rate: AuthRateLimitService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() req: AuthRequest, @Query() page: PageDto) { return this.vehicles.list(req.principal.userId, page.limit, page.offset); }

  @Post()
  async create(@Req() req: AuthRequest, @Body() input: CreateVehicleDto) {
    await this.rate.consume(`vehicle-create:${req.principal.userId}`, 20, 3600);
    return this.vehicles.create(req.principal.userId, input);
  }
  @Get(':id')
  @Header('Cache-Control', 'no-store')
  get(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) { return this.vehicles.get(req.principal.userId, id); }

  @Patch(':id')
  async update(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() input: VehicleDetailsDto) {
    await this.rate.consume(`vehicle-edit:${req.principal.userId}`, 60, 3600);
    return this.vehicles.update(req.principal.userId, id, input);
  }

  @Post(':id/files/:slot')
  @UseInterceptors(FileInterceptor('file', { limits: { files: 1, fields: 0, fileSize: 10 * 1024 * 1024 } }))
  async upload(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Param('slot') slot: string, @UploadedFile() file?: { buffer: Buffer }) {
    await this.rate.consume(`vehicle-upload:${req.principal.userId}`, 100, 3600);
    if (!file?.buffer.length) throw new BadRequestException('Choose a photo or document to upload.');
    return this.vehicles.upload(req.principal.userId, id, slot, file.buffer);
  }
  @Post(':id/submit')
  submit(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) { return this.vehicles.submit(req.principal.userId, id); }

  @Get(':id/files/:fileId/access')
  @Header('Cache-Control', 'no-store')
  async access(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Param('fileId', ParseUUIDPipe) fileId: string) {
    await this.rate.consume(`vehicle-access:${req.principal.userId}`, 100, 3600);
    return this.vehicles.access(req.principal.userId, id, fileId);
  }
}
