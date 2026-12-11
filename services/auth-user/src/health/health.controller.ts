import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../infrastructure/database.service';
import { PublicEndpoint } from '../security/public-endpoint.decorator';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get('live')
  @PublicEndpoint()
  @ApiOperation({ summary: 'Process liveness' })
  live() { return { status: 'ok', service: 'auth-user' }; }

  @Get('ready')
  @PublicEndpoint()
  @ApiOperation({ summary: 'Database readiness' })
  async ready() {
    try {
      await this.database.query('SELECT 1 FROM auth_schema.sessions LIMIT 1');
      return { status: 'ok', service: 'auth-user', database: 'ok' };
    } catch {
      throw new ServiceUnavailableException('Database is not ready');
    }
  }
}
