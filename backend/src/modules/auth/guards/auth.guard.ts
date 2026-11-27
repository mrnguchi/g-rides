import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { SessionService } from '../session.service';
import { AuthPrincipal } from '../auth.types';

export type AuthRequest = Request & { principal: AuthPrincipal };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const match = /^Bearer ([^ ]+)$/i.exec(request.headers.authorization ?? '');
    if (!match?.[1])
      throw new UnauthorizedException('Authentication required.');
    request.principal = await this.sessions.authenticate(match[1]);
    return true;
  }
}
