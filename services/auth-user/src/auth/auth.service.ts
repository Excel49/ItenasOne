import { Injectable, Logger, UnauthorizedException, ConflictException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../infrastructure/database.service';
import type { AuthenticatedUser, UserRole } from '../security/user.guards';
import type { LoginDto, RegisterDto } from './auth.dto';

const BCRYPT_COST = 12;
const ROLE_CODES: UserRole[] = ['MHS', 'DSN', 'PTG', 'ADM'];

type UserRow = {
  id: string; nim_nip: string; nama: string; email: string; password_hash: string;
  role_id: number; role: UserRole; unit_id: string | null; status: string; created_at: Date;
};

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  private readonly refreshSecret = process.env.JWT_REFRESH_SECRET;

  constructor(private readonly database: DatabaseService, private readonly jwt: JwtService) {
    if (!this.refreshSecret || this.refreshSecret.length < 32) throw new Error('JWT_REFRESH_SECRET must be set to at least 32 characters');
  }

  async onModuleInit() {
    const bootstrap = {
      nim_nip: process.env.BOOTSTRAP_ADMIN_NIM_NIP?.trim(),
      nama: process.env.BOOTSTRAP_ADMIN_NAME?.trim(),
      email: process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase(),
      password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
    };
    const configured = Object.values(bootstrap).filter(Boolean).length;
    if (configured === 0) return;
    if (configured !== 4 || (bootstrap.password?.length ?? 0) < 16) {
      throw new Error('All BOOTSTRAP_ADMIN_* variables are required together; password must be at least 16 characters');
    }
    const existing = await this.database.query<{ id: string; role: UserRole }>(
      `SELECT u.id,r.name AS role FROM auth_schema.users u JOIN auth_schema.roles r ON r.id=u.role_id WHERE u.nim_nip=$1`,
      [bootstrap.nim_nip],
    );
    if (existing.rowCount) {
      if (existing.rows[0].role !== 'ADM') throw new Error('Bootstrap administrator identity already belongs to a non-ADM account');
      this.logger.log('Bootstrap administrator is already provisioned');
      return;
    }
    const hash = await bcrypt.hash(bootstrap.password!, BCRYPT_COST);
    await this.database.query(
      `INSERT INTO auth_schema.users(nim_nip,nama,email,password_hash,role_id)
       SELECT $1,$2,$3,$4,id FROM auth_schema.roles WHERE name='ADM'`,
      [bootstrap.nim_nip, bootstrap.nama, bootstrap.email, hash],
    );
    this.logger.warn('Created the configured bootstrap administrator account');
  }

  async register(dto: RegisterDto) {
    const nimNip = dto.nim_nip.trim();
    const email = dto.email.trim().toLowerCase();
    const name = dto.nama.trim();
    if (!nimNip || !name) throw new BadRequestException('NIM/NIP and name cannot be blank');
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_COST);
    try {
      const created = await this.database.query<{ id: string }>(
        `INSERT INTO auth_schema.users (nim_nip, nama, email, password_hash, role_id)
         SELECT $1, $2, $3, $4, r.id FROM auth_schema.roles r WHERE r.name = 'MHS'
         RETURNING id`,
        [nimNip, name, email, passwordHash],
      );
      if (created.rowCount !== 1) throw new Error('The default MHS role is missing');
      const user = await this.findById(created.rows[0].id);
      this.logger.log(`Registered user ${user.id}`);
      return { user: this.publicUser(user), ...await this.issueTokens(user) };
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new ConflictException('NIM/NIP or email is already registered');
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const identifier = dto.nim_nip.trim();
    const result = await this.database.query<UserRow>(
      `SELECT u.id, u.nim_nip, u.nama, u.email, u.password_hash, u.role_id,
              r.name AS role, u.unit_id, u.status, u.created_at
       FROM auth_schema.users u JOIN auth_schema.roles r ON r.id = u.role_id
       WHERE u.nim_nip = $1
       LIMIT 1`,
      [identifier],
    );
    const user = result.rows[0];
    if (!user || user.status !== 'ACTIVE' || !(await bcrypt.compare(dto.password, user.password_hash))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return { user: this.publicUser(user), ...await this.issueTokens(user) };
  }

  async refresh(token: string) {
    let payload: { sub?: string; token_use?: string; sid?: string; jti?: string };
    try {
      payload = await this.jwt.verifyAsync(token, { secret: this.refreshSecret, algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (payload.token_use !== 'refresh' || !payload.sub || !payload.sid || !payload.jti) throw new UnauthorizedException('Invalid refresh token');
    const user = await this.findById(payload.sub);
    if (user.status !== 'ACTIVE') throw new UnauthorizedException('Account is inactive');
    const nextJti = randomUUID();
    const rotated = await this.database.query(
      `UPDATE auth_schema.sessions
       SET refresh_jti=$3, expires_at=now() + interval '7 days'
       WHERE id=$1 AND user_id=$2 AND refresh_jti=$4 AND revoked_at IS NULL AND expires_at > now()
       RETURNING id`,
      [payload.sid, user.id, nextJti, payload.jti],
    );
    if (!rotated.rowCount) throw new UnauthorizedException('Refresh token has expired, been rotated, or revoked');
    return { user: this.publicUser(user), ...await this.signTokens(user, payload.sid, nextJti) };
  }

  async logout(user: AuthenticatedUser) {
    await this.database.query(
      'UPDATE auth_schema.sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE id=$1 AND user_id=$2',
      [user.sessionId, user.id],
    );
    this.logger.log(`Client ended session for user ${user.id}`);
    return { logged_out: true, revoked: true };
  }

  async issueTokens(user: UserRow) {
    const sessionId = randomUUID();
    const refreshJti = randomUUID();
    await this.database.query(
      `INSERT INTO auth_schema.sessions(id,user_id,refresh_jti,expires_at)
       VALUES($1,$2,$3,now() + interval '7 days')`,
      [sessionId, user.id, refreshJti],
    );
    return this.signTokens(user, sessionId, refreshJti);
  }

  private async signTokens(user: UserRow, sessionId: string, refreshJti: string) {
    const common = { sub: user.id, role: user.role, unit_id: user.unit_id ?? null, sid: sessionId };
    const access_token = await this.jwt.signAsync({ ...common, token_use: 'access' }, { expiresIn: '30m', algorithm: 'HS256' });
    const refresh_token = await this.jwt.signAsync({ ...common, jti: refreshJti, token_use: 'refresh' }, { secret: this.refreshSecret, expiresIn: '7d', algorithm: 'HS256' });
    return { access_token, refresh_token, token_type: 'Bearer', expires_in: 1800, refresh_expires_in: 604800 };
  }

  async validateSession(sessionId: string, userId: string, role: string, unitId: string | null) {
    const result = await this.database.query(
      `SELECT r.name AS role,u.unit_id FROM auth_schema.sessions s
       JOIN auth_schema.users u ON u.id=s.user_id
       JOIN auth_schema.roles r ON r.id=u.role_id
       WHERE s.id=$1 AND s.user_id=$2 AND s.revoked_at IS NULL
         AND s.expires_at > now() AND u.status='ACTIVE'`,
      [sessionId, userId],
    );
    const current = result.rows[0] as { role: string; unit_id: string | null } | undefined;
    return Boolean(current && current.role === role && current.unit_id === unitId);
  }

  async findById(id: string): Promise<UserRow> {
    const result = await this.database.query<UserRow>(
      `SELECT u.id, u.nim_nip, u.nama, u.email, u.password_hash, u.role_id,
              r.name AS role, u.unit_id, u.status, u.created_at
       FROM auth_schema.users u JOIN auth_schema.roles r ON r.id = u.role_id
       WHERE u.id = $1`,
      [id],
    );
    if (!result.rows[0]) throw new UnauthorizedException('User account is no longer available');
    return result.rows[0];
  }

  async listAssignableOfficers(unitId: string) {
    const result = await this.database.query<{ id: string; nama: string; nim_nip: string }>(
      `SELECT u.id,u.nama,u.nim_nip
       FROM auth_schema.users u JOIN auth_schema.roles r ON r.id=u.role_id
       WHERE r.name='PTG' AND u.status='ACTIVE' AND u.unit_id=$1
       ORDER BY u.nama,u.id`,
      [unitId],
    );
    return result.rows;
  }

  async listActiveAdministrators() {
    const result = await this.database.query<{ id: string; nama: string }>(
      `SELECT u.id,u.nama FROM auth_schema.users u JOIN auth_schema.roles r ON r.id=u.role_id
       WHERE r.name='ADM' AND u.status='ACTIVE' ORDER BY u.nama,u.id`,
    );
    return result.rows;
  }

  async listActiveLostFoundStaff() {
    const result = await this.database.query<{ id: string; nama: string }>(
      `SELECT u.id,u.nama FROM auth_schema.users u JOIN auth_schema.roles r ON r.id=u.role_id
       WHERE r.name='PTG' AND u.status='ACTIVE' ORDER BY u.nama,u.id LIMIT 200`,
    );
    return result.rows;
  }

  publicUser(user: UserRow) {
    return { id: user.id, nim_nip: user.nim_nip, nama: user.nama, email: user.email, role: user.role, unit_id: user.unit_id, status: user.status, created_at: user.created_at };
  }

  async updateProfile(userId: string, fields: { nama?: string; email?: string }) {
    const name = fields.nama?.trim();
    const email = fields.email?.trim().toLowerCase();
    if (name === '' || email === '') throw new BadRequestException('Profile fields cannot be blank');
    try {
      const updated = await this.database.query<{ id: string }>(
        `UPDATE auth_schema.users
         SET nama = COALESCE($2, nama), email = COALESCE($3, email)
         WHERE id = $1 AND status = 'ACTIVE' RETURNING id`,
        [userId, name ?? null, email ?? null],
      );
      if (!updated.rowCount) throw new UnauthorizedException('User account is no longer available');
      return this.publicUser(await this.findById(userId));
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new ConflictException('Email is already registered');
      throw error;
    }
  }

  validRole(value: string): value is UserRole { return ROLE_CODES.includes(value as UserRole); }
}
