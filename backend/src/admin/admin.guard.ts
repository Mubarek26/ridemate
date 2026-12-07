import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AdminRole } from '@prisma/client';
import { timingSafeEqual } from 'crypto';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { ADMIN_PUBLIC_KEY, ADMIN_ROLES_KEY, AuthenticatedAdmin } from './admin-roles.decorator';

interface AdminJwtPayload {
  sub: string;
  email: string;
  role: AdminRole;
  type: 'admin_access';
}

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService,
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isAdminPublic = this.reflector.getAllAndOverride<boolean>(ADMIN_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isAdminPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { admin?: AuthenticatedAdmin }>();

    const requiredRoles = this.reflector.getAllAndOverride<AdminRole[]>(ADMIN_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const ipAddress =
      typeof request.headers['x-forwarded-for'] === 'string'
        ? request.headers['x-forwarded-for'].split(',')[0].trim()
        : request.ip;

    let admin: AuthenticatedAdmin | null = null;

    const authHeader = request.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const secret =
        this.config.get<string>('ADMIN_JWT_SECRET') ??
        this.config.getOrThrow<string>('JWT_ACCESS_SECRET');
      try {
        const payload = await this.jwtService.verifyAsync<AdminJwtPayload>(token, { secret });
        if (payload.type !== 'admin_access') {
          throw new UnauthorizedException({
            statusCode: 401,
            code: 'INVALID_ADMIN_TOKEN',
            message: 'Invalid admin token type',
          });
        }
        const record = await this.prisma.adminUser.findUnique({
          where: { id: payload.sub },
          select: { id: true, email: true, fullName: true, role: true, isActive: true },
        });
        if (!record || !record.isActive) {
          throw new UnauthorizedException({
            statusCode: 401,
            code: 'ADMIN_DISABLED',
            message: 'Admin account is inactive or missing',
          });
        }
        admin = {
          id: record.id,
          email: record.email,
          fullName: record.fullName,
          role: record.role,
          ipAddress,
        };
      } catch (err) {
        if (err instanceof UnauthorizedException) {
          throw err;
        }
        throw new UnauthorizedException({
          statusCode: 401,
          code: 'INVALID_ADMIN_TOKEN',
          message: 'Admin token is invalid or expired',
        });
      }
    } else {
      // Optional machine-to-machine fallback via X-Admin-Key
      const provided = request.headers['x-admin-key'];
      const expected = this.config.get<string>('ADMIN_API_KEY');
      if (typeof provided === 'string' && expected && expected.length > 0) {
        const a = Buffer.from(provided);
        const b = Buffer.from(expected);
        if (a.length === b.length && timingSafeEqual(a, b)) {
          admin = {
            id: null,
            email: 'api-key@system',
            fullName: 'API Key Super Admin',
            role: 'super_admin',
            ipAddress,
          };
        }
      }
    }

    if (!admin) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: 'ADMIN_AUTH_REQUIRED',
        message: 'Valid admin Bearer token or X-Admin-Key is required',
      });
    }

    if (requiredRoles && requiredRoles.length > 0 && !requiredRoles.includes(admin.role)) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'ADMIN_FORBIDDEN',
        message: `Role ${admin.role} is not permitted for this action`,
      });
    }

    request.admin = admin;
    return true;
  }
}
