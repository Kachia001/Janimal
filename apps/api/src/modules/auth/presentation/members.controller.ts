import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags, PickType } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'
import { Transform } from 'class-transformer'
import { IsBoolean, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator'
import { Public, Roles, type AuthenticatedRequest } from '../../../common/access.guard'
import { RequestSignal } from '../../../common/operation.interceptor'
import { PageQuery } from '../../../common/pagination'
import { MembersService } from '../application/members.service'
import { CredentialsDto } from './auth.dto'

class MemberQuery extends PageQuery {
  @ApiPropertyOptional({ maxLength: 254 })
  @IsOptional()
  @IsString()
  @MaxLength(254)
  search?: string
}
class ProfileDto {
  @ApiProperty()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 50)
  displayName!: string
}
class SuspensionDto {
  @ApiProperty() @IsBoolean() suspended!: boolean
}
class CurrentPasswordDto {
  @ApiProperty({ format: 'password' }) @IsString() @Length(12, 128) currentPassword!: string
}
class ChangePasswordDto extends CurrentPasswordDto {
  @ApiProperty({ format: 'password' }) @IsString() @Length(12, 128) newPassword!: string
}
class ResetPasswordDto extends PickType(ChangePasswordDto, ['newPassword'] as const) {
  @ApiProperty() @Matches(/^[\w-]{43}$/) token!: string
}
class ForgotPasswordDto extends PickType(CredentialsDto, ['email'] as const) {}

@ApiTags('회원')
@Controller('auth')
export class ProfileController {
  constructor(private readonly members: MembersService) {}

  @Patch('me')
  @ApiBearerAuth()
  rename(
    @Req() req: AuthenticatedRequest,
    @Body() body: ProfileDto,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.members.rename(req.user.id, body.displayName, signal)
  }

  @Delete('me')
  @ApiBearerAuth()
  @UseGuards(ThrottlerGuard)
  withdraw(
    @Req() req: AuthenticatedRequest,
    @Body() body: CurrentPasswordDto,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.members.withdraw(req.user, body.currentPassword, signal)
  }

  @Patch('password')
  @ApiBearerAuth()
  @UseGuards(ThrottlerGuard)
  change(
    @Req() req: AuthenticatedRequest,
    @Body() body: ChangePasswordDto,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.members.change(req.user.id, body.currentPassword, body.newPassword, signal)
  }

  @Public()
  @Post('password/forgot')
  @HttpCode(202)
  @UseGuards(ThrottlerGuard)
  forgot(@Body() body: ForgotPasswordDto, @RequestSignal() signal: AbortSignal) {
    return this.members.forgot(body.email, signal)
  }

  @Public()
  @Post('password/reset')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  reset(@Body() body: ResetPasswordDto, @RequestSignal() signal: AbortSignal) {
    return this.members.reset(body.token, body.newPassword, signal)
  }
}

@ApiTags('회원 관리')
@ApiBearerAuth()
@Roles('ADMIN', 'SUPER_ADMIN')
@Controller('admin/users')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Query() query: MemberQuery, @RequestSignal() signal: AbortSignal) {
    return this.members.list(query, signal)
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  detail(@Param('id', ParseUUIDPipe) id: string, @RequestSignal() signal: AbortSignal) {
    return this.members.detail(id, signal)
  }

  @Patch(':id/suspension')
  suspend(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SuspensionDto,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.members.suspend(req.user, id, body.suspended, signal)
  }
}
