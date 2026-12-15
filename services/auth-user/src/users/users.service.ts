import { Injectable, BadRequestException, NotFoundException, ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseService } from '../infrastructure/database.service';
import { AuthService } from '../auth/auth.service';
import type { UserRole } from '../security/user.guards';

@Injectable()
export class UsersService {
  constructor(private readonly database: DatabaseService, private readonly auth: AuthService) {}

  async list(limitValue?: string, offsetValue?: string) {
    const limit = Math.min(Math.max(Number(limitValue) || 25, 1), 100);
    const offset = Math.max(Number(offsetValue) || 0, 0);
    const result = await this.database.query(
      `SELECT u.id, u.nim_nip, u.nama, u.email, r.name AS role, u.unit_id, u.status, u.created_at
       FROM auth_schema.users u JOIN auth_schema.roles r ON r.id = u.role_id
       ORDER BY u.created_at DESC LIMIT $1 OFFSET $2`,
      [limit, offset],
    );
    return { items: result.rows, limit, offset };
  }

  async changeRole(id: string, role: UserRole) {
    const result = await this.database.query(
      `UPDATE auth_schema.users u SET role_id = r.id
       FROM auth_schema.roles r WHERE u.id = $1 AND r.name = $2 RETURNING u.id`,
      [id, role],
    );
    if (!result.rowCount) throw new NotFoundException('User or role was not found');
    await this.database.query('UPDATE auth_schema.sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE user_id=$1', [id]);
    return this.auth.publicUser(await this.auth.findById(id));
  }

  async changeStatus(id: string, status: 'ACTIVE' | 'INACTIVE') {
    const result = await this.database.query('UPDATE auth_schema.users SET status = $2 WHERE id = $1 RETURNING id', [id, status]);
    if (!result.rowCount) throw new NotFoundException('User was not found');
    await this.database.query('UPDATE auth_schema.sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE user_id=$1', [id]);
    return this.auth.publicUser(await this.auth.findById(id));
  }

  async setUnit(id: string, unitId: string | null) {
    if (unitId) {
      const directoryBase = (process.env.DIRECTORY_NOTIFICATION_SERVICE_URL ?? 'http://directory-notification:3002').replace(/\/$/, '');
      const internalKey = process.env.INTERNAL_SERVICE_KEY;
      if (!internalKey) throw new ServiceUnavailableException('Internal service authentication is not configured');
      let response: Response;
      try {
        response = await fetch(`${directoryBase}/internal/units/${unitId}`, {
          headers: { 'x-internal-key': internalKey },
          signal: AbortSignal.timeout(3000),
        });
      } catch {
        throw new ServiceUnavailableException('Directory service is temporarily unavailable');
      }
      if (response.status === 404) throw new BadRequestException('Directory unit was not found');
      if (!response.ok) throw new ServiceUnavailableException('Directory service rejected unit validation');
    }
    const result = await this.database.query('UPDATE auth_schema.users SET unit_id=$2 WHERE id=$1 RETURNING id', [id, unitId]);
    if (!result.rowCount) throw new NotFoundException('User was not found');
    await this.database.query('UPDATE auth_schema.sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE user_id=$1', [id]);
    return this.auth.publicUser(await this.auth.findById(id));
  }
}
