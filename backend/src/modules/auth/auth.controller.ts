import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshDto,
  RegisterDto,
  ResendSignupDto,
  ResetPasswordDto,
  SignupCodeDto,
} from './dto/auth.dto';
import { AuthGuard, AuthRequest } from './guards/auth.guard';
import { AuthRateGuard } from './guards/auth-rate.guard';

@Controller('auth')
@UseGuards(AuthRateGuard)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @Post('register')
  @Header('Cache-Control', 'no-store')
  register(@Body() input: RegisterDto) {
    return this.auth.register(input);
  }

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  login(@Body() input: LoginDto) {
    return this.auth.login(input);
  }

  @Post('verify-signup')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  verify(@Body() input: SignupCodeDto) {
    return this.auth.verifySignup(input);
  }

  @Post('resend-verification')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  resend(@Body() input: ResendSignupDto) {
    return this.auth.resend(input);
  }

  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  refresh(@Body() input: RefreshDto) {
    return this.sessions.refresh(input.refreshToken);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  @Header('Cache-Control', 'no-store')
  me(@Req() request: AuthRequest) {
    return this.auth.me(request.principal.userId);
  }

  @Post('logout')
  @UseGuards(AuthGuard)
  @HttpCode(204)
  logout(@Req() request: AuthRequest) {
    return this.sessions.logout(request.principal);
  }

  @Post('logout-all')
  @UseGuards(AuthGuard)
  @HttpCode(204)
  logoutAll(@Req() request: AuthRequest) {
    return this.sessions.logout(request.principal, true);
  }

  @Post('forgot-password')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  forgot(@Body() input: ForgotPasswordDto) {
    return this.auth.forgotPassword(input.identifier);
  }

  @Post('reset-password')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  reset(@Body() input: ResetPasswordDto) {
    return this.auth.resetPassword(input);
  }
}
