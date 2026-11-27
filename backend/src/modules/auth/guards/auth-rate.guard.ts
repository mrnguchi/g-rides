import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AuthRateLimitService } from '../auth-rate-limit.service';

@Injectable()
export class AuthRateGuard implements CanActivate {
  constructor(private readonly limits: AuthRateLimitService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    // Do not trust client-supplied forwarding headers; configure trusted proxies at deployment.
    const ip = request.ip ?? request.socket.remoteAddress ?? 'unknown';
    await this.limits.consume(`auth-ip:${ip}`, 100, 60);
    await this.limits.consume(
      `auth-route:${context.getHandler().name}:${ip}`,
      20,
      60,
    );
    return true;
  }
}
