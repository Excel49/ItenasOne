import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: '152024056' })
  @IsString() @IsNotEmpty() @MaxLength(30)
  nim_nip!: string;

  @ApiProperty({ example: 'Nama Pengguna' })
  @IsString() @IsNotEmpty() @MaxLength(160)
  nama!: string;

  @ApiProperty({ example: 'pengguna@example.invalid' })
  @IsEmail() @MaxLength(254)
  email!: string;

  @ApiProperty({ minLength: 12, maxLength: 128 })
  @IsString() @MinLength(12) @MaxLength(128)
  password!: string;
}

export class LoginDto {
  @ApiProperty({ example: '152024056' })
  @IsString() @IsNotEmpty() @MaxLength(254)
  nim_nip!: string;

  @ApiProperty()
  @IsString() @IsNotEmpty() @MaxLength(128)
  password!: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString() @IsNotEmpty()
  refresh_token!: string;
}

export class SessionValidationDto {
  @IsUUID() session_id!: string;
  @IsUUID() user_id!: string;
  @IsIn(['MHS', 'DSN', 'PTG', 'ADM']) role!: string;
  @IsOptional() @IsUUID() unit_id?: string | null;
}

