import pg from 'pg';
import { config } from '../config.js';

export const pool = new pg.Pool({
  host: config.dbHost,
  port: config.dbPort,
  database: config.dbName,
  user: config.dbUser,
  password: config.dbPassword,
  options: '-c search_path=directory_notification_schema,public',
  application_name: 'itenas-one-directory-notification',
  max: 10,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (error) => console.error('Unexpected idle DB client error', error));
