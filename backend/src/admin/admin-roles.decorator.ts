import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { AdminRole } from '@prisma/client';
import { Request } from 'express';

export const ADMIN_ROLES_KEY = 'adminRoles';
export const AdminRoles = (...roles: AdminRole[]) => SetMetadata(ADMIN_ROLES_KEY, roles);

export const ADMIN_PUBLIC_KEY = 'adminPublic';
export const AdminPublic = () => SetMetadata(ADMIN_PUBLIC_KEY, true);

export interface AuthenticatedAdmin {
  id: string | null;
  email: string;
  fullName: string;
  role: AdminRole;
  ipAddress?: string;
}

export const CurrentAdmin = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedAdmin => {
    const request = ctx.switchToHttp().getRequest<Request & { admin: AuthenticatedAdmin }>();
    return request.admin;
  },
);
