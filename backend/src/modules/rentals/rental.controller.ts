import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthRequest } from '../auth/guards/auth.guard';
import { AuthRateLimitService } from '../auth/auth-rate-limit.service';
import {
  ListingDto,
  PageDto,
  RentalDecisionDto,
  RequestRentalDto,
} from './rental.dto';
import { ListingService } from './listing.service';
import { RentalService } from './rental.service';
import { HandoverService } from './handover.service';
import { HandoverActionDto } from './rental.dto';

@Controller('rentals')
@UseGuards(AuthGuard)
export class RentalController {
  constructor(
    private readonly listings: ListingService,
    private readonly rentals: RentalService,
    private readonly handovers: HandoverService,
    private readonly rate: AuthRateLimitService,
  ) {}

  private async throttle(req: AuthRequest) {
    await this.rate.consume(`rentals:${req.principal.userId}`, 120, 60);
  }

  @Post('requests/:id/handover')
  async handover(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() input: HandoverActionDto) {
    await this.throttle(req);
    return this.handovers.confirm(req.principal.userId, id, input.action, input.problem);
  }

  @Get('listings')
  @Header('Cache-Control', 'no-store')
  async listingsIndex(@Req() req: AuthRequest, @Query() page: PageDto) {
    await this.throttle(req);
    return this.listings.list(req.principal.userId, false, page);
  }
  @Get('owner/listings')
  @Header('Cache-Control', 'no-store')
  async fleet(@Req() req: AuthRequest, @Query() page: PageDto) {
    await this.throttle(req);
    return this.listings.list(req.principal.userId, true, page);
  }
  @Post('owner/listings')
  async createListing(@Req() req: AuthRequest, @Body() input: ListingDto) {
    await this.throttle(req);
    return this.listings.create(req.principal.userId, input);
  }
  @Put('owner/listings/:id')
  async editListing(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ListingDto,
  ) {
    await this.throttle(req);
    return this.listings.update(req.principal.userId, id, input);
  }
  @Post('requests')
  async submit(@Req() req: AuthRequest, @Body() input: RequestRentalDto) {
    await this.rate.consume(`rental-submit:${req.principal.userId}`, 20, 60);
    return this.rentals.submit(req.principal.userId, input);
  }
  @Get('requests')
  @Header('Cache-Control', 'no-store')
  async activity(@Req() req: AuthRequest, @Query() page: PageDto) {
    await this.throttle(req);
    return this.rentals.list(req.principal.userId, false, page);
  }
  @Get('owner/requests')
  @Header('Cache-Control', 'no-store')
  async inbox(@Req() req: AuthRequest, @Query() page: PageDto) {
    await this.throttle(req);
    return this.rentals.list(req.principal.userId, true, page);
  }
  @Get('requests/:id')
  @Header('Cache-Control', 'no-store')
  async details(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.throttle(req);
    return this.rentals.get(req.principal.userId, id);
  }
  @Post('requests/:id/decision')
  async decide(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: RentalDecisionDto,
  ) {
    await this.throttle(req);
    return this.rentals.decide(req.principal.userId, id, input.decision);
  }
  @Post('requests/:id/cancel')
  async cancel(
    @Req() req: AuthRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.throttle(req);
    return this.rentals.cancel(req.principal.userId, id);
  }
}
