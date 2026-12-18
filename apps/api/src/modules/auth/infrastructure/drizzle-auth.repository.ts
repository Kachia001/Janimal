import { Injectable } from '@nestjs/common'
import { and, eq, gt, isNull, lte, ne } from 'drizzle-orm'
import { ApplicationError } from '../../../common/errors/app-error'
import { DatabaseService } from '../../../database/database.service'
import { sessions, signupCodes, users } from '../../../database/schema'
import type { AuthRepository, ManagedRole } from '../domain/auth.repository'

export const account = {
  id: users.id,
  email: users.email,
  role: users.role,
  displayName: users.displayName,
}
export const active = and(isNull(users.withdrawnAt), isNull(users.suspendedAt))

@Injectable()
export class DrizzleAuthRepository implements AuthRepository {
  constructor(private readonly database: DatabaseService) {}

  issueSignupCode(emailHash: string, codeHash: string, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const now = Date.now()
      const expiresAt = new Date(now + 15 * 60_000)
      await tx.delete(signupCodes).where(lte(signupCodes.expiresAt, new Date(now)))
      const [issued] = await tx
        .insert(signupCodes)
        .values({ emailHash, codeHash, expiresAt })
        .onConflictDoUpdate({
          target: signupCodes.emailHash,
          set: { codeHash, expiresAt },
          setWhere: lte(signupCodes.expiresAt, new Date(expiresAt.getTime() - 60_000)),
        })
        .returning({ emailHash: signupCodes.emailHash })
      if (!issued) throw new ApplicationError('TOO_MANY_REQUESTS')
    })
  }

  register(
    email: string,
    passwordHash: string,
    signal: AbortSignal,
    verification?: { emailHash: string; codeHash: string },
  ) {
    return this.database.transaction(signal, async (tx) => {
      if (verification) {
        const [used] = await tx
          .delete(signupCodes)
          .where(
            and(
              eq(signupCodes.emailHash, verification.emailHash),
              eq(signupCodes.codeHash, verification.codeHash),
              gt(signupCodes.expiresAt, new Date()),
            ),
          )
          .returning({ emailHash: signupCodes.emailHash })
        if (!used) throw new ApplicationError('INVALID_SIGNUP_CODE')
      }
      const [user] = await tx
        .insert(users)
        .values({ email, passwordHash })
        .onConflictDoNothing({ target: users.email })
        .returning(account)
      return user
    })
  }

  credentials(email: string, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const [user] = await tx
        .select({ ...account, passwordHash: users.passwordHash })
        .from(users)
        .where(and(eq(users.email, email), active))
      return user
    })
  }

  startSession(
    userId: string,
    passwordHash: string,
    tokenHash: string,
    expiresAt: Date,
    signal: AbortSignal,
  ) {
    return this.database.transaction(signal, async (tx) => {
      const [current] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, userId), active, eq(users.passwordHash, passwordHash)))
        .for('update')
      if (!current) throw new ApplicationError('UNAUTHENTICATED')
      await tx.delete(sessions).where(lte(sessions.expiresAt, new Date()))
      await tx.insert(sessions).values({ userId, tokenHash, expiresAt })
    })
  }

  resolve(tokenHash: string, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const [user] = await tx
        .select(account)
        .from(sessions)
        .innerJoin(users, eq(users.id, sessions.userId))
        .where(and(active, eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
      return user
    })
  }

  endSession(tokenHash: string, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      await tx.delete(sessions).where(eq(sessions.tokenHash, tokenHash))
    })
  }

  setRole(id: string, role: ManagedRole, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const [updated] = await tx
        .update(users)
        .set({ role })
        .where(and(eq(users.id, id), ne(users.role, 'SUPER_ADMIN'), isNull(users.withdrawnAt)))
        .returning(account)
      return updated
    })
  }
}
