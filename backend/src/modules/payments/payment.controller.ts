import { Transform } from 'class-transformer';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsIn, IsUUID, Matches } from 'class-validator';
import { AuthGuard, AuthRequest } from '../auth/guards/auth.guard';
import { AuthRateLimitService } from '../auth/auth-rate-limit.service';
import { PaymentService } from './payment.service';
import { GatewayData } from './campay.client';

export class StartPayment {
  @IsUUID('4') idempotencyKey!: string;
  @Transform(({value}: {value: unknown}) => typeof value === 'string' ? value.replace(/^\+?237/, '') : value)
  @Matches(/^6\d{8}$/) phone!: string;
  @IsIn(['MTN', 'ORANGE']) method!: string;
}

@Controller('payments')
export class PaymentController {
  constructor(
    private readonly payments: PaymentService,
    private readonly rate: AuthRateLimitService,
  ) {}

  @Post('campay/callback')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async callback(@Body() body: GatewayData) {
    // Global cap protects gateway lookup load; polling remains the fallback.
    await this.rate.consume('campay:callback', 300, 60);
    return this.payments.callback(body);
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  @Header('Cache-Control', 'no-store')
  async get(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    await this.rate.consume(`payment:read:${req.principal.userId}`, 60, 60);
    return this.payments.get(req.principal.userId, id);
  }

  @Post(':id/attempts')
  @UseGuards(AuthGuard)
  @Header('Cache-Control', 'no-store')
  async start(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: StartPayment,
  ) {
    await this.rate.consume(`payment:start:${req.principal.userId}`, 10, 60);
    return this.payments.initiate(
      req.principal.userId,
      id,
      body.idempotencyKey,
      `237${body.phone}`,
      body.method,
    );
  }
}
