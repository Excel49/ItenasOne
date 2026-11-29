import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/current-user.decorator';
import type { AuthenticatedUser } from '../security/user.guards';
import { ForwardedUserGuard } from '../security/user.guards';
import { AuthService } from './auth.service';
import { LoginDto, RefreshDto, RegisterDto } from './auth.dto';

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
  @ApiOperation({ summary: 'Exchange a stateless refresh token for a new token pair' })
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
export class InternalUsersController {
  constructor(private readonly auth: AuthService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Resolve assignment identity for an internal service' })
  async assignmentIdentity(@Param('id', new ParseUUIDPipe()) id: string) {
    const user = await this.auth.findById(id);
    return { id: user.id, role: user.role, unit_id: user.unit_id, status: user.status };
  }
}
