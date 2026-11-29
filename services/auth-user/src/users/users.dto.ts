import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateProfileDto {
  @ApiProperty({ required: false, maxLength: 160 })
  @IsOptional() @IsString() @MinLength(1) @MaxLength(160)
  nama?: string;

  @ApiProperty({ required: false, maxLength: 254 })
  @IsOptional() @IsEmail() @MaxLength(254)
  email?: string;
}

export class UpdateRoleDto {
  @ApiProperty({ enum: ['MHS', 'DSN', 'PTG', 'ADM'] })
  @IsIn(['MHS', 'DSN', 'PTG', 'ADM'])
  role!: 'MHS' | 'DSN' | 'PTG' | 'ADM';
}

export class UpdateStatusDto {
  @ApiProperty({ enum: ['ACTIVE', 'INACTIVE'] })
  @IsIn(['ACTIVE', 'INACTIVE'])
  status!: 'ACTIVE' | 'INACTIVE';
}
