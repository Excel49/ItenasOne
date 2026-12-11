import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { openApiDocument } from './openapi.document';
import { buildProxyMiddleware } from './proxy/proxy.middleware';

async function bootstrap() {
  if (!process.env.INTERNAL_SERVICE_KEY) throw new Error('INTERNAL_SERVICE_KEY is required');
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });
  app.use(helmet());
  app.enableCors({
    origin: [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  SwaggerModule.setup('api-docs', app, openApiDocument as any);

  app.use('/api/v1', buildProxyMiddleware(app.get(JwtService)));
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  Logger.log(`API Gateway listening on ${port}`, 'Bootstrap');
}

bootstrap().catch((error) => {
  console.error('API Gateway startup failed', error);
  process.exit(1);
});
