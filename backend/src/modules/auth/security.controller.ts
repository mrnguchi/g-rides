import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthRequest } from './guards/auth.guard';
import { AuthRateGuard } from './guards/auth-rate.guard';
import { SecurityService } from './security.service';
import {
  ChangePasswordDto,
  ContactVerificationDto,
  VerifyContactDto,
} from './dto/security.dto';

@Controller('auth/security')
@UseGuards(AuthGuard, AuthRateGuard)
export class SecurityController {
  constructor(private readonly security: SecurityService) {}
  @Post('password')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  password(@Req() request: AuthRequest, @Body() input: ChangePasswordDto) {
    return this.security.changePassword(request.principal, input);
  }
  @Get('sessions')
  @Header('Cache-Control', 'no-store')
  sessions(@Req() request: AuthRequest) {
    return this.security.sessions(request.principal);
  }
  @Delete('sessions/others')
  @Header('Cache-Control', 'no-store')
  others(@Req() request: AuthRequest) {
    return this.security.revoke(request.principal);
  }
  @Delete('sessions/:id')
  @Header('Cache-Control', 'no-store')
  revoke(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.security.revoke(request.principal, id);
  }
  @Post('contact/request')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  requestContact(
    @Req() request: AuthRequest,
    @Body() input: ContactVerificationDto,
  ) {
    return this.security.requestContact(request.principal, input.channel);
  }
  @Post('contact/verify')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  verifyContact(@Req() request: AuthRequest, @Body() input: VerifyContactDto) {
    return this.security.verifyContact(request.principal, input);
  }
}
