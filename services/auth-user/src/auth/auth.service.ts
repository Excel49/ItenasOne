import { Injectable, Logger, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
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
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly refreshSecret = process.env.JWT_REFRESH_SECRET;

  constructor(private readonly database: DatabaseService, private readonly jwt: JwtService) {
    if (!this.refreshSecret || this.refreshSecret.length < 32) throw new Error('JWT_REFRESH_SECRET must be set to at least 32 characters');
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
    let payload: { sub?: string; token_use?: string };
    try {
      payload = await this.jwt.verifyAsync(token, { secret: this.refreshSecret, algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (payload.token_use !== 'refresh' || !payload.sub) throw new UnauthorizedException('Invalid refresh token');
    const user = await this.findById(payload.sub);
    if (user.status !== 'ACTIVE') throw new UnauthorizedException('Account is inactive');
    return { user: this.publicUser(user), ...await this.issueTokens(user) };
  }

  logout(user: AuthenticatedUser) {
    this.logger.log(`Client ended session for user ${user.id}`);
    return { logged_out: true, instruction: 'Discard the access and refresh tokens on the client. Stateless tokens remain valid until expiry.' };
  }

  async issueTokens(user: UserRow) {
    const common = { sub: user.id, role: user.role, unit_id: user.unit_id ?? null };
    const access_token = await this.jwt.signAsync({ ...common, token_use: 'access' }, { expiresIn: '30m', algorithm: 'HS256' });
    const refresh_token = await this.jwt.signAsync({ ...common, token_use: 'refresh' }, { secret: this.refreshSecret, expiresIn: '7d', algorithm: 'HS256' });
    return { access_token, refresh_token, token_type: 'Bearer', expires_in: 1800, refresh_expires_in: 604800 };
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
