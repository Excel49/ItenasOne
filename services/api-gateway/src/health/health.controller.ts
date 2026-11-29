import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

const checks = [
  ['auth-user', process.env.AUTH_SERVICE_URL ?? 'http://auth-user:3001'],
  ['complaint-ticket', process.env.COMPLAINT_SERVICE_URL ?? 'http://complaint-ticket:8001'],
  ['lost-found', process.env.LOST_FOUND_SERVICE_URL ?? 'http://lost-found:8002'],
  ['directory-notification', process.env.DIRECTORY_NOTIFICATION_SERVICE_URL ?? 'http://directory-notification:3002'],
] as const;

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get('live')
  @ApiOperation({ summary: 'Gateway liveness' })
  live() { return { status: 'ok', service: 'api-gateway' }; }

  @Get('ready')
  @ApiOperation({ summary: 'Check that all downstream services are ready' })
  async ready() {
    const results = await Promise.all(checks.map(async ([name, base]) => {
      try {
        const response = await fetch(`${base}/health/ready`, { signal: AbortSignal.timeout(2500) });
        return { service: name, status: response.ok ? 'ok' : 'unavailable' };
      } catch {
        return { service: name, status: 'unavailable' };
      }
    }));
    const healthy = results.every((result) => result.status === 'ok');
    if (!healthy) throw new ServiceUnavailableException({ error: { code: 'DEPENDENCY_UNAVAILABLE', message: 'One or more services are not ready', dependencies: results } });
    return { status: 'ok', service: 'api-gateway', dependencies: results };
  }
}
