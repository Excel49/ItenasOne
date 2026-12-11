import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

export type UserRole = 'MHS' | 'DSN' | 'PTG' | 'ADM';
export type AuthenticatedUser = { id: string; role: UserRole; unitId: string | null; sessionId: string };
export const REQUIRED_ROLES = 'requiredRoles';
export const Roles = (...roles: UserRole[]) => SetMetadata(REQUIRED_ROLES, roles);

@Injectable()
export class ForwardedUserGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request & { authenticatedUser: AuthenticatedUser }>();
    const id = request.header('x-user-id');
    const role = request.header('x-user-role');
    const unitId = request.header('x-user-unit-id') ?? null;
    const sessionId = request.header('x-session-id');
    if (!id || !/^[0-9a-f-]{36}$/i.test(id) || !['MHS', 'DSN', 'PTG', 'ADM'].includes(role ?? '')) {
      throw new UnauthorizedException('A valid user session is required');
    }
    if (!sessionId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) {
      throw new UnauthorizedException('A valid user session is required');
    }
    request.authenticatedUser = { id, role: role as UserRole, unitId, sessionId };
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride<UserRole[]>(REQUIRED_ROLES, [context.getHandler(), context.getClass()]);
    if (!allowed?.length) return true;
    const user = context.switchToHttp().getRequest<Request & { authenticatedUser?: AuthenticatedUser }>().authenticatedUser;
    if (!user || !allowed.includes(user.role)) throw new ForbiddenException('Your role cannot perform this operation');
    return true;
  }
}
