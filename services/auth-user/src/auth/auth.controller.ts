import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/current-user.decorator';
import type { AuthenticatedUser } from '../security/user.guards';
import { ForwardedUserGuard } from '../security/user.guards';
import { InternalServiceGuard } from '../security/internal-service.guard';
import { AuthService } from './auth.service';
import { LoginDto, RefreshDto, RegisterDto, SessionValidationDto } from './auth.dto';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a user with the default MHS role' })
  register(@Body() dto: RegisterDto) { return this.auth.register(dto); }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in using NIM/NIP and password' })
  login(@Body() dto: LoginDto) { return this.auth.login(dto); }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate a session-bound refresh token and issue a new token pair' })
  refresh(@Body() dto: RefreshDto) { return this.auth.refresh(dto.refresh_token); }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ForwardedUserGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'End the client session; discard both tokens' })
  logout(@CurrentUser() user: AuthenticatedUser) { return this.auth.logout(user); }
}

@ApiTags('Internal')
@Controller('auth/internal/users')
@UseGuards(InternalServiceGuard)
export class InternalUsersController {
  constructor(private readonly auth: AuthService) {}

  @Get('administrators')
  @ApiOperation({ summary: 'List active administrator recipients for internal service notifications' })
  async activeAdministrators() {
    return { items: await this.auth.listActiveAdministrators() };
  }

  @Get('active-petugas')
  @ApiOperation({ summary: 'List active PTG recipients for internal Lost & Found task notifications' })
  async activeLostFoundStaff() {
    return { items: await this.auth.listActiveLostFoundStaff() };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Resolve assignment identity for an internal service' })
  async assignmentIdentity(@Param('id', new ParseUUIDPipe()) id: string) {
    const user = await this.auth.findById(id);
    return { id: user.id, nim_nip: user.nim_nip, nama: user.nama, role: user.role, unit_id: user.unit_id, status: user.status };
  }

  @Get('unit/:unitId/officers')
  @ApiOperation({ summary: 'List active PTG accounts associated with a unit for internal assignment' })
  async officersForUnit(@Param('unitId', new ParseUUIDPipe()) unitId: string) {
    return { items: await this.auth.listAssignableOfficers(unitId) };
  }

}

@ApiTags('Internal')
@Controller('auth/internal/sessions')
@UseGuards(InternalServiceGuard)
export class InternalSessionsController {
  constructor(private readonly auth: AuthService) {}

  @Post('validate')
  @ApiOperation({ summary: 'Validate a session for the API Gateway (internal only)' })
  async validate(@Body() body: SessionValidationDto) {
    return { active: await this.auth.validateSession(body.session_id, body.user_id, body.role, body.unit_id ?? null) };
  }
}
