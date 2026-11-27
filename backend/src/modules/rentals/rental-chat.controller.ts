import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PrismaService } from '../../database/prisma.service';
import { AuthGuard, AuthRequest } from '../auth/guards/auth.guard';
import { AuthRateLimitService } from '../auth/auth-rate-limit.service';
import { RentalService } from './rental.service';

class MessageInput {
  @IsUUID() clientId!: string;
  @IsString() @MinLength(1) @MaxLength(4000) text!: string;
}
class MessagePage {
  @IsOptional() @IsUUID() before?: string;
}

@Controller('rentals/requests/:id/messages')
@UseGuards(AuthGuard)
export class RentalChatController {
  constructor(
    private readonly db: PrismaService,
    private readonly rentals: RentalService,
    private readonly rate: AuthRateLimitService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() page: MessagePage,
  ) {
    await this.rate.consume(
      `rental-chat-read:${req.principal.userId}`,
      120,
      60,
    );
    await this.rentals.get(req.principal.userId, id); // Only the two booking participants can read or send.
    return this.db.$queryRaw`
      SELECT id,sender_id AS "senderId",body AS text,created_at AS "sentAt" FROM rental_messages
      WHERE rental_id=${id}::uuid AND (${page.before ?? null}::uuid IS NULL OR (created_at,id)<
        (SELECT created_at,id FROM rental_messages WHERE id=${page.before ?? null}::uuid AND rental_id=${id}::uuid))
      ORDER BY created_at DESC,id DESC LIMIT 50`;
  }

  @Post()
  async send(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: MessageInput,
  ) {
    await this.rate.consume(`rental-chat-send:${req.principal.userId}`, 40, 60);
    await this.rentals.get(req.principal.userId, id);
    if (!input.text.trim()) throw new BadRequestException('Enter a message.');
    // The client reuses this key after an uncertain network response, preventing duplicate messages.
    const [message] = await this.db.$queryRaw<unknown[]>`
      INSERT INTO rental_messages(rental_id,sender_id,client_id,body)
      VALUES (${id}::uuid,${req.principal.userId}::uuid,${input.clientId}::uuid,${input.text.trim()})
      ON CONFLICT(rental_id,sender_id,client_id) DO UPDATE SET client_id=EXCLUDED.client_id
      RETURNING id,sender_id AS "senderId",body AS text,created_at AS "sentAt"`;
    return message;
  }
}
