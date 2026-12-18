import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'
import { Public, Roles, type AuthenticatedRequest } from '../../../common/access.guard'
import { RequestSignal } from '../../../common/operation.interceptor'
import { AuthService } from '../application/auth.service'
import { CredentialsDto, EmailDto, LoginDto, RoleDto } from './auth.dto'

@ApiTags('회원')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('signup/code')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  signupCode(@Body() dto: EmailDto, @RequestSignal() signal: AbortSignal) {
    return this.auth.sendSignupCode(dto.email, signal)
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('signup')
  signup(@Body() dto: CredentialsDto, @RequestSignal() signal: AbortSignal) {
    return this.auth.signup(dto.email, dto.password, signal, dto.code)
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  login(@Body() dto: LoginDto, @RequestSignal() signal: AbortSignal) {
    return this.auth.login(dto.email, dto.password, signal)
  }

  @ApiBearerAuth()
  @Get('me')
  @Header('Cache-Control', 'no-store')
  me(@Req() request: AuthenticatedRequest) {
    return request.user
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(200)
  logout(@Headers('authorization') header: string, @RequestSignal() signal: AbortSignal) {
    return this.auth.logout(header.slice('Bearer '.length), signal)
  }

  @ApiBearerAuth()
  @Roles('SUPER_ADMIN')
  @Patch('users/:id/role')
  setRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RoleDto,
    @RequestSignal() signal: AbortSignal,
  ) {
    return this.auth.setRole(id, dto.role, signal)
  }
}
