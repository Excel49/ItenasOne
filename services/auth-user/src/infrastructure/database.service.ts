import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { Pool, type QueryResult, type QueryResultRow } from 'pg';

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  private readonly pool: Pool;

  constructor() {
    const schema = process.env.DB_SCHEMA ?? 'auth_schema';
    if (schema !== 'auth_schema') throw new Error('Auth service DB_SCHEMA must be auth_schema');
    this.pool = new Pool({
      host: process.env.DB_HOST ?? 'postgres',
      port: Number(process.env.DB_PORT ?? 5432),
      database: process.env.DB_NAME ?? 'itenas_one',
      user: process.env.DB_USER ?? 'auth_app',
      password: process.env.DB_PASSWORD,
      options: '-c search_path=auth_schema,public',
      application_name: 'itenas-one-auth-user',
      max: 10,
      connectionTimeoutMillis: 5000,
    });
  }

  query<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
    return this.pool.query<T>(sql, params);
  }

  async onApplicationShutdown() {
    await this.pool.end();
  }
}
