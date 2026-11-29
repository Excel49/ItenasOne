import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { HealthController } from './health/health.controller';

const accessSecret = process.env.JWT_ACCESS_SECRET;
if (!accessSecret || accessSecret.length < 32) throw new Error('JWT_ACCESS_SECRET must be set to at least 32 characters');

@Module({
  imports: [JwtModule.register({ secret: accessSecret, verifyOptions: { algorithms: ['HS256'] } })],
  controllers: [HealthController],
})
export class AppModule {}
