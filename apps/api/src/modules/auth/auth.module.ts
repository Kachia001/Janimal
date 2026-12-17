import { Module } from '@nestjs/common'
import { ThrottlerModule } from '@nestjs/throttler'
import { DatabaseModule } from '../../database/database.module'
import { AuthService } from './application/auth.service'
import { AUTH_REPOSITORY } from './domain/auth.repository'
import { DrizzleAuthRepository } from './infrastructure/drizzle-auth.repository'
import { AuthController } from './presentation/auth.controller'
import { MembersController, ProfileController } from './presentation/members.controller'
import { MemberRepository } from './infrastructure/member.repository'
import { ResetMailer } from './infrastructure/reset-mailer'
import { MembersService } from './application/members.service'
import { SessionResolver } from '../../common/access.guard'

@Module({
  imports: [DatabaseModule, ThrottlerModule.forRoot([{ ttl: 60000, limit: 10 }])],
  controllers: [AuthController, ProfileController, MembersController],
  providers: [
    AuthService,
    MembersService,
    MemberRepository,
    ResetMailer,
    { provide: SessionResolver, useExisting: AuthService },
    { provide: AUTH_REPOSITORY, useClass: DrizzleAuthRepository },
  ],
  exports: [SessionResolver],
})
export class AuthModule {}
