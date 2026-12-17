import { Injectable } from '@nestjs/common'
import { and, eq, gt, isNull, lte, ne } from 'drizzle-orm'
import { ApplicationError } from '../../../common/errors/app-error'
import { DatabaseService } from '../../../database/database.service'
import { sessions, users } from '../../../database/schema'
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

  register(email: string, passwordHash: string, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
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
