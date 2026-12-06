import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';
import { Request } from 'express';

@Injectable()
export class AdminApiKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.headers['x-admin-key'];
    const expected = this.config.get<string>('ADMIN_API_KEY');

    if (typeof provided !== 'string' || !expected || expected.length === 0) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: 'INVALID_ADMIN_KEY',
        message: 'Valid X-Admin-Key header required',
      });
    }

    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: 'INVALID_ADMIN_KEY',
        message: 'Valid X-Admin-Key header required',
      });
    }

    return true;
  }
}
