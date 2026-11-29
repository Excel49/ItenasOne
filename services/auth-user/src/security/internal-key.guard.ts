import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { PUBLIC_ENDPOINT } from './public-endpoint.decorator';

@Injectable()
export class InternalKeyGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_ENDPOINT, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;
    const request = context.switchToHttp().getRequest<Request>();
    if (request.path.startsWith('/api-docs') || request.path === '/api-json' || request.path === '/api-docs-json') return true;
    const expected = process.env.INTERNAL_SERVICE_KEY;
    const provided = request.header('x-internal-key') ?? '';
    if (!expected || provided.length !== expected.length || !timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) {
      throw new UnauthorizedException('Internal service authentication required');
    }
    return true;
  }
}
