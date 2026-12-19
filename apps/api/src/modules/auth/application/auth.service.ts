import { createHash, randomBytes } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import type { SessionResolver } from '../../../common/access.guard'
import {
  ApplicationError,
  DomainError,
  InfrastructureError,
} from '../../../common/errors/app-error'
import { ResetMailer } from '../infrastructure/reset-mailer'
import { AUTH_REPOSITORY, type AuthRepository, type ManagedRole } from '../domain/auth.repository'
import { hashPassword, verifyPassword } from './password'

export function digest(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

@Injectable()
export class AuthService implements SessionResolver {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly repository: AuthRepository,
    private readonly mailer: ResetMailer,
  ) {}

  private get requiresVerification() {
    if (process.env.SIGNUP_EMAIL_VERIFICATION === 'false') return false
    return process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production'
  }

  async sendSignupCode(email: string, signal: AbortSignal) {
    if (!this.requiresVerification) return { required: false }
    this.mailer.ensureConfigured()
    const token = randomBytes(16).toString('hex')
    await this.repository.issueSignupCode(digest(email), digest(token), signal)
    try {
      await this.mailer.send(email, token, 'signup')
    } catch (cause) {
      throw new InfrastructureError('DEPENDENCY_UNAVAILABLE', { cause })
    }
    return { required: true }
  }

  async signup(email: string, password: string, signal: AbortSignal, code?: string) {
    let verification
    if (this.requiresVerification) {
      if (!code) throw new ApplicationError('INVALID_SIGNUP_CODE')
      verification = { emailHash: digest(email), codeHash: digest(code) }
    }
    const hash = await hashPassword(password)
    const account = await this.repository.register(email, hash, signal, verification)
    if (!account) throw new DomainError('CONFLICT')
    return account
  }

  async login(email: string, password: string, signal: AbortSignal) {
    const length = Array.from(password).length
    const demoEmail = process.env.DEMO_USER_EMAIL?.trim().toLowerCase()
    if (length < 12 && !(length === 9 && demoEmail && email === demoEmail)) {
      throw new ApplicationError('VALIDATION_FAILED')
    }
    const user = await this.repository.credentials(email, signal)
    const valid = await verifyPassword(password, user?.passwordHash)
    if (!valid || !user || (length < 12 && user.role !== 'USER')) {
      throw new ApplicationError('UNAUTHENTICATED')
    }

    const accessToken = randomBytes(32).toString('base64url')
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
    await this.repository.startSession(
      user.id,
      user.passwordHash,
      digest(accessToken),
      expiresAt,
      signal,
    )
    return {
      accessToken,
      expiresAt,
      user: { id: user.id, email: user.email, role: user.role, displayName: user.displayName },
    }
  }

  resolve(token: string) {
    return this.repository.resolve(digest(token), AbortSignal.timeout(5000))
  }

  async logout(token: string, signal: AbortSignal) {
    await this.repository.endSession(digest(token), signal)
    return { loggedOut: true }
  }

  async setRole(id: string, role: ManagedRole, signal: AbortSignal) {
    const user = await this.repository.setRole(id, role, signal)
    if (!user) throw new ApplicationError('NOT_FOUND')
    return user
  }
}
