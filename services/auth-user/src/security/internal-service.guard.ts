import { timingSafeEqual } from 'node:crypto';
import { CanActivate, ExecutionContext, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';

@Injectable()
export class InternalServiceGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.INTERNAL_SERVICE_KEY;
    if (!expected) throw new ServiceUnavailableException('Internal service authentication is not configured');

    const supplied = context.switchToHttp().getRequest<Request>().header('x-internal-key');
    if (!supplied) throw new UnauthorizedException('Internal service key is required');

    const expectedBytes = Buffer.from(expected);
    const suppliedBytes = Buffer.from(supplied);
    if (expectedBytes.length !== suppliedBytes.length || !timingSafeEqual(expectedBytes, suppliedBytes)) {
      throw new UnauthorizedException('Internal service key is invalid');
    }
    return true;
  }
}
