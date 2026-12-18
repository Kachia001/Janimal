import type { Principal } from '../../../common/access.guard'

export const AUTH_REPOSITORY = Symbol('AuthRepository')
export type Account = Principal & { email: string; displayName: string | null }
export type ManagedRole = 'USER' | 'ADMIN'

export interface AuthRepository {
  issueSignupCode(emailHash: string, codeHash: string, signal: AbortSignal): Promise<void>
  register(
    email: string,
    passwordHash: string,
    signal: AbortSignal,
    verification?: { emailHash: string; codeHash: string },
  ): Promise<Account | undefined>
  credentials(
    email: string,
    signal: AbortSignal,
  ): Promise<(Account & { passwordHash: string }) | undefined>
  startSession(
    userId: string,
    passwordHash: string,
    tokenHash: string,
    expiresAt: Date,
    signal: AbortSignal,
  ): Promise<void>
  resolve(tokenHash: string, signal: AbortSignal): Promise<Account | undefined>
  endSession(tokenHash: string, signal: AbortSignal): Promise<void>
  setRole(id: string, role: ManagedRole, signal: AbortSignal): Promise<Account | undefined>
}
