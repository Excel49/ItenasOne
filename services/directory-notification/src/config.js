const required = ['DB_PASSWORD', 'INTERNAL_SERVICE_KEY'];
for (const name of required) {
  if (!process.env[name]) throw new Error(`${name} is required`);
}
if (process.env.DB_SCHEMA && process.env.DB_SCHEMA !== 'directory_notification_schema') {
  throw new Error('DB_SCHEMA must be directory_notification_schema');
}

export const config = Object.freeze({
  port: Number(process.env.PORT ?? 3002),
  dbHost: process.env.DB_HOST ?? 'postgres',
  dbPort: Number(process.env.DB_PORT ?? 5432),
  dbName: process.env.DB_NAME ?? 'itenas_one',
  dbUser: process.env.DB_USER ?? 'directory_app',
  dbPassword: process.env.DB_PASSWORD,
  internalKey: process.env.INTERNAL_SERVICE_KEY,
});
