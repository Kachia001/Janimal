import { randomUUID } from 'node:crypto'
import { Injectable } from '@nestjs/common'
import { and, count, desc, eq, gt, inArray, isNull, ne, or, sql } from 'drizzle-orm'
import type { Principal } from '../../../common/access.guard'
import { ApplicationError, DomainError } from '../../../common/errors/app-error'
import { DatabaseService, type Transaction } from '../../../database/database.service'
import { animalRequests, favorites, sessions, users } from '../../../database/schema'
import { account, active } from './drizzle-auth.repository'

const summary = { ...account, createdAt: users.createdAt, suspendedAt: users.suspendedAt }
const clearReset = { resetHash: null, resetExpiresAt: null }

async function revoke(tx: Transaction, userId: string) {
  await tx.delete(sessions).where(eq(sessions.userId, userId))
}

@Injectable()
export class MemberRepository {
  constructor(private readonly db: DatabaseService) {}

  list(offset: number, size: number, signal: AbortSignal, search?: string) {
    return this.db.transaction(signal, async (tx) => {
      const visible = and(
        isNull(users.withdrawnAt),
        search
          ? or(
              sql`strpos(lower(${users.email}), lower(${search})) > 0`,
              sql`strpos(lower(${users.displayName}), lower(${search})) > 0`,
            )
          : undefined,
      )
      const items = await tx
        .select(summary)
        .from(users)
        .where(visible)
        .orderBy(desc(users.createdAt), desc(users.id))
        .offset(offset)
        .limit(size)
      const [row] = await tx.select({ total: count() }).from(users).where(visible)
      return { items, total: row.total }
    })
  }

  detail(id: string, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const [user] = await tx
        .select(summary)
        .from(users)
        .where(and(eq(users.id, id), isNull(users.withdrawnAt)))
      if (!user) throw new ApplicationError('NOT_FOUND')
      return user
    })
  }

  suspend(actor: Principal, id: string, suspended: boolean, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const [target] = await tx
        .select({ role: users.role })
        .from(users)
        .where(and(eq(users.id, id), isNull(users.withdrawnAt)))
        .for('update')
      if (!target) throw new ApplicationError('NOT_FOUND')
      if (
        actor.id === id ||
        target.role === 'SUPER_ADMIN' ||
        (actor.role !== 'SUPER_ADMIN' && target.role !== 'USER')
      )
        throw new ApplicationError('FORBIDDEN')
      const [user] = await tx
        .update(users)
        .set({ suspendedAt: suspended ? new Date() : null, ...clearReset })
        .where(eq(users.id, id))
        .returning(summary)
      if (suspended) await revoke(tx, id)
      return user
    })
  }

  rename(id: string, displayName: string, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const [user] = await tx
        .update(users)
        .set({ displayName })
        .where(and(active, eq(users.id, id)))
        .returning(account)
      if (!user) throw new ApplicationError('UNAUTHENTICATED')
      return user
    })
  }

  password(id: string, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const [row] = await tx
        .select({ hash: users.passwordHash })
        .from(users)
        .where(and(eq(users.id, id), active))
      return row?.hash
    })
  }

  changePassword(id: string, previous: string, passwordHash: string, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const [user] = await tx
        .update(users)
        .set({ passwordHash, ...clearReset })
        .where(and(eq(users.id, id), eq(users.passwordHash, previous), active))
        .returning({ id: users.id })
      if (!user) throw new DomainError('CONFLICT')
      await revoke(tx, id)
      return { changed: true }
    })
  }

  withdraw(id: string, previous: string, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const [user] = await tx
        .update(users)
        .set({
          email: randomUUID() + '@withdrawn.invalid',
          passwordHash: '',
          displayName: null,
          withdrawnAt: new Date(),
          role: 'USER',
          ...clearReset,
        })
        .where(
          and(
            active,
            eq(users.id, id),
            ne(users.role, 'SUPER_ADMIN'),
            eq(users.passwordHash, previous),
          ),
        )
        .returning({ id: users.id })
      if (!user) throw new DomainError('CONFLICT')
      const [open] = await tx
        .select({ id: animalRequests.id })
        .from(animalRequests)
        .where(
          and(
            eq(animalRequests.applicantId, id),
            inArray(animalRequests.status, ['PENDING', 'APPROVED']),
          ),
        )
        .limit(1)
      if (open) throw new DomainError('CONFLICT')
      await revoke(tx, id)
      await tx.delete(favorites).where(eq(favorites.userId, id))
      return { withdrawn: true }
    })
  }

  issueReset(email: string, resetHash: string, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const [row] = await tx
        .update(users)
        .set({ resetHash, resetExpiresAt: new Date(Date.now() + 15 * 60 * 1000) })
        .where(and(active, eq(users.email, email)))
        .returning({ id: users.id })
      return !!row
    })
  }

  reset(resetHash: string, passwordHash: string, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const [user] = await tx
        .update(users)
        .set({ passwordHash, ...clearReset })
        .where(and(active, eq(users.resetHash, resetHash), gt(users.resetExpiresAt, new Date())))
        .returning({ id: users.id })
      if (!user) throw new ApplicationError('BAD_REQUEST')
      await revoke(tx, user.id)
      return { changed: true }
    })
  }
}
