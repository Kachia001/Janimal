import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { IsEmail, IsIn, IsString, Length, Matches, MaxLength, ValidateIf } from 'class-validator'
import type { ManagedRole } from '../domain/auth.repository'

export class EmailDto {
  @ApiProperty({ format: 'email' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(254)
  email!: string
}

export class LoginDto extends EmailDto {
  @ApiProperty({ minLength: 9, maxLength: 128, format: 'password', writeOnly: true })
  @IsString()
  @Length(9, 128)
  password!: string
}

export class CredentialsDto extends EmailDto {
  @ApiPropertyOptional({
    writeOnly: true,
    description: '가입 인증이 활성화된 경우 필요한 이메일 인증 코드',
  })
  @ValidateIf((_, value) => value !== undefined)
  @Matches(/^[a-f0-9]{32}$/)
  code?: string

  @ApiProperty({ minLength: 12, maxLength: 128, format: 'password', writeOnly: true })
  @IsString()
  @Length(12, 128)
  password!: string
}

export class RoleDto {
  @ApiProperty({ enum: ['USER', 'ADMIN'] })
  @IsIn(['USER', 'ADMIN'])
  role!: ManagedRole
}
