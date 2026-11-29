import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../security/user.guards';

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): AuthenticatedUser => {
  return (context.switchToHttp().getRequest<Request & { authenticatedUser: AuthenticatedUser }>()).authenticatedUser;
});
