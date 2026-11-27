import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean, Matches, MaxLength } from 'class-validator';
import { PrismaService } from '../../database/prisma.service';
import { AuthGuard, AuthRequest } from '../auth/guards/auth.guard';
import { AuthRateLimitService } from '../auth/auth-rate-limit.service';
import { PageDto } from '../rentals/rental.dto';

class RegisterDeviceDto {
  @Matches(/^(ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_-]+\]$/)
  @MaxLength(255)
  token!: string;
  @IsBoolean() enabled = true;
}

@Controller('notifications')
@UseGuards(AuthGuard)
export class NotificationController {
  constructor(
    private readonly db: PrismaService,
    private readonly rate: AuthRateLimitService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async inbox(@Req() req: AuthRequest, @Query() page: PageDto) {
    const userId = req.principal.userId;
    await this.rate.consume(`notifications:${userId}`, 120, 60);
    const items = await this.db.$queryRaw`
      SELECT id,kind,title,body,resource_id AS "rentalId",workspace,read_at AS "readAt",created_at AS "createdAt"
      FROM app_notifications WHERE recipient_id=${userId}::uuid ORDER BY created_at DESC,id DESC LIMIT ${page.limit} OFFSET ${page.offset}`;
    const [count] = await this.db.$queryRaw<
      { unread: number }[]
    >`SELECT count(*)::int AS unread FROM app_notifications WHERE recipient_id=${userId}::uuid AND read_at IS NULL`;
    return { items, unread: count?.unread ?? 0 };
  }
  @Post(':id/read')
  async read(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    await this.rate.consume(`notifications:${req.principal.userId}`, 120, 60);
    await this.db
      .$executeRaw`UPDATE app_notifications SET read_at=COALESCE(read_at,now()) WHERE id=${id}::uuid AND recipient_id=${req.principal.userId}::uuid`;
    return { read: true };
  }
  @Post('devices')
  async register(@Req() req: AuthRequest, @Body() input: RegisterDeviceDto) {
    await this.rate.consume(`push-register:${req.principal.userId}`, 20, 60);
    const [device] = await this.db.$queryRaw<{ id: string }[]>`
      INSERT INTO push_devices(user_id,session_id,token,enabled)
      VALUES (${req.principal.userId}::uuid,${req.principal.sessionId}::uuid,${input.token},${input.enabled})
      ON CONFLICT(token) DO UPDATE SET user_id=excluded.user_id,session_id=excluded.session_id,
        enabled=excluded.enabled,updated_at=now() RETURNING id`;
    return device;
  }
  @Delete('devices/:id')
  async unregister(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.rate.consume(`push-register:${req.principal.userId}`, 20, 60);
    await this.db
      .$executeRaw`UPDATE push_devices SET enabled=false WHERE id=${id}::uuid AND user_id=${req.principal.userId}::uuid`;
    return { removed: true };
  }
}
