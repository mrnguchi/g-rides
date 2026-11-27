import { Controller, Get, Header, Query, Req, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { PrismaService } from '../../database/prisma.service';
import { AuthGuard, AuthRequest } from '../auth/guards/auth.guard';
import { AuthRateLimitService } from '../auth/auth-rate-limit.service';

class InboxPage {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100000) offset = 0;
}

/** A conversation exists only once a participant has saved a message. */
@Controller('rentals/conversations')
@UseGuards(AuthGuard)
export class RentalConversationsController {
  constructor(private readonly db: PrismaService, private readonly rate: AuthRateLimitService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Req() req: AuthRequest, @Query() page: InboxPage) {
    await this.rate.consume(`rental-inbox:${req.principal.userId}`, 60, 60);
    return this.db.$queryRaw`
      SELECT r.id AS "rentalId", m.id, m.sender_id AS "senderId", m.body AS text,
        m.created_at AS "sentAt"
      FROM rental_requests r
      JOIN LATERAL (
        SELECT id,sender_id,body,created_at FROM rental_messages
        WHERE rental_id=r.id ORDER BY created_at DESC,id DESC LIMIT 1
      ) m ON true
      WHERE r.owner_id=${req.principal.userId}::uuid OR r.renter_id=${req.principal.userId}::uuid
      ORDER BY m.created_at DESC,m.id DESC LIMIT 50 OFFSET ${page.offset}`;
  }
}
