import { ApiProperty } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { IsEmail, IsIn, IsString, Length, MaxLength } from 'class-validator'
import type { ManagedRole } from '../domain/auth.repository'

class EmailDto {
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
