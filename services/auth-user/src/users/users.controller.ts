import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/current-user.decorator';
import { AuthService } from '../auth/auth.service';
import type { AuthenticatedUser } from '../security/user.guards';
import { ForwardedUserGuard, Roles, RolesGuard } from '../security/user.guards';
import { UpdateProfileDto, UpdateRoleDto, UpdateStatusDto, UpdateUnitDto } from './users.dto';
import { UsersService } from './users.service';

@ApiTags('Profile')
@ApiBearerAuth()
@UseGuards(ForwardedUserGuard)
@Controller('auth')
export class UsersController {
  constructor(private readonly auth: AuthService, private readonly users: UsersService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get the authenticated user profile' })
  async profile(@CurrentUser() user: AuthenticatedUser) {
    const row = await this.auth.findById(user.id);
    if (row.status !== 'ACTIVE') throw new ForbiddenException('Account is inactive');
    return this.auth.publicUser(row);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update name and/or email for the authenticated user' })
  updateProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    if (dto.nama === undefined && dto.email === undefined) throw new BadRequestException('At least one profile field must be provided');
    return this.auth.updateProfile(user.id, dto);
  }
}

@ApiTags('User administration')
@ApiBearerAuth()
@UseGuards(ForwardedUserGuard, RolesGuard)
@Roles('ADM')
@Controller('auth/admin/users')
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'List users (ADM only)' })
  list(@Query('limit') limit?: string, @Query('offset') offset?: string) {
    return this.users.list(limit, offset);
  }

  @Patch(':id/role')
  @ApiOperation({ summary: 'Change a user role (ADM only)' })
  changeRole(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateRoleDto) {
    return this.users.changeRole(id, dto.role);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Activate or deactivate a user (ADM only)' })
  changeStatus(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateStatusDto) {
    return this.users.changeStatus(id, dto.status);
  }

  @Patch(':id/unit')
  @ApiOperation({ summary: 'Set or clear a user directory-unit association (ADM only)' })
  setUnit(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateUnitDto) {
    if (!Object.hasOwn(dto, 'unit_id')) throw new BadRequestException('unit_id must be provided; use null to clear the association');
    return this.users.setUnit(id, dto.unit_id ?? null);
  }
}
