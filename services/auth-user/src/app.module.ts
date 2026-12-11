import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuthController, InternalSessionsController, InternalUsersController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { HealthController } from './health/health.controller';
import { DatabaseService } from './infrastructure/database.service';
import { InternalKeyGuard } from './security/internal-key.guard';
import { ForwardedUserGuard, RolesGuard } from './security/user.guards';
import { AdminUsersController, UsersController } from './users/users.controller';
import { UsersService } from './users/users.service';

const accessSecret = process.env.JWT_ACCESS_SECRET;
if (!accessSecret || accessSecret.length < 32) {
  throw new Error('JWT_ACCESS_SECRET must be set to at least 32 characters');
}

@Module({
  imports: [JwtModule.register({ secret: accessSecret, signOptions: { algorithm: 'HS256' } })],
  controllers: [AuthController, InternalUsersController, InternalSessionsController, UsersController, AdminUsersController, HealthController],
  providers: [
    DatabaseService,
    AuthService,
    UsersService,
    InternalKeyGuard,
    { provide: APP_GUARD, useExisting: InternalKeyGuard },
    ForwardedUserGuard,
    RolesGuard,
  ],
})
export class AppModule {}
