import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { config } from './config.js';
import { pool } from './db/pool.js';
import { asyncRoute, errorHandler } from './http/errors.js';
import { requireInternalKey } from './http/internal-auth.js';
import { openapi } from './openapi.js';
import { directoryRouter } from './routes/directory.routes.js';
import { notificationInternalRouter, notificationRouter } from './routes/notification.routes.js';

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost', methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization'] }));
app.use(express.json({ limit: '256kb', strict: true }));

app.get('/health/live', (_req, res) => res.json({ status: 'ok', service: 'directory-notification' }));
app.get('/health/ready', asyncRoute(async (_req, res) => {
  await pool.query('SELECT 1 FROM directory_notification_schema.service_units LIMIT 1');
  res.json({ status: 'ok', service: 'directory-notification', database: 'ok' });
}));
app.get('/openapi.json', (_req, res) => res.json(openapi));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));
app.use('/directory', requireInternalKey, directoryRouter);
app.use('/notifications', requireInternalKey, notificationRouter);
app.use('/internal', requireInternalKey, notificationInternalRouter);
app.use(errorHandler);
app.use((_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route was not found' } }));

const server = app.listen(config.port, '0.0.0.0', () => console.log(`Directory & Notification Service listening on ${config.port}`));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => { await pool.end(); process.exit(0); }));
}
