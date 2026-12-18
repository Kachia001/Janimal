import { Injectable } from '@nestjs/common'
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  max,
  ne,
  or,
  sql,
} from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { pageResult, type PageQuery } from '../../../common/pagination'
import type { Principal } from '../../../common/access.guard'
import { ApplicationError, DomainError } from '../../../common/errors/app-error'
import { DatabaseService, type Transaction } from '../../../database/database.service'
import {
  animals,
  animalRequests as requests,
  chatGreetings,
  chatMessages as messages,
  requestEvents,
  users,
} from '../../../database/schema'
import { greetingVersion } from './chat-greeting'

// All staff can observe. Check the current assignment under lock for mutations.
async function room(tx: Transaction, id: string, actor: Principal, access: 'view' | 'write') {
  const query = tx
    .select({
      applicantId: requests.applicantId,
      handler: requests.handledBy,
      greetingId: requests.greetingId,
      status: requests.status,
    })
    .from(requests)
    .where(and(eq(requests.id, id), eq(requests.type, 'INQUIRY')))
  const [row] = await (access === 'write' ? query.for('update') : query)
  if (!row) throw new ApplicationError('NOT_FOUND')
  const staff = actor.id !== row.applicantId
  if (staff) {
    if (actor.role === 'USER') throw new ApplicationError('NOT_FOUND')
    if (access === 'write' && row.handler && actor.id !== row.handler) {
      const [assigned] = await tx
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.id, row.handler),
            ne(users.role, 'USER'),
            isNull(users.suspendedAt),
            isNull(users.withdrawnAt),
          ),
        )
      if (assigned) throw new ApplicationError('FORBIDDEN')
    }
  }
  return { ...row, staff }
}

@Injectable()
export class ChatRepository {
  constructor(private readonly database: DatabaseService) {}

  greeting(signal: AbortSignal) {
    return this.database.transaction(signal, (tx) => greetingVersion(tx))
  }

  saveGreeting(message: string, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const [saved] = await tx.insert(chatGreetings).values({ message }).returning()
      return saved
    })
  }

  unread(actor: Principal, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const [row] = await tx
        .select({ unread: count() })
        .from(requests)
        .innerJoin(messages, eq(messages.requestId, requests.id))
        .where(
          and(
            eq(requests.applicantId, actor.id),
            eq(requests.type, 'INQUIRY'),
            ne(messages.senderId, actor.id),
            isNull(messages.readAt),
          ),
        )
      return row
    })
  }

  list(
    actor: Principal,
    staff: boolean,
    page: PageQuery & { room?: string; animal?: string; q?: string },
    signal: AbortSignal,
  ) {
    return this.database.transaction(signal, async (tx) => {
      const handler = alias(users, 'handler')
      const canManage = and(
        ne(requests.applicantId, actor.id),
        or(
          isNull(requests.handledBy),
          eq(requests.handledBy, actor.id),
          eq(handler.role, 'USER'),
          isNotNull(handler.suspendedAt),
          isNotNull(handler.withdrawnAt),
        ),
      )
      const visible = and(
        eq(requests.type, 'INQUIRY'),
        page.room ? eq(requests.id, page.room) : undefined,
        page.animal
          ? and(
              eq(requests.animalId, page.animal),
              inArray(requests.status, ['PENDING', 'ANSWERED']),
            )
          : undefined,
        staff ? undefined : eq(requests.applicantId, actor.id),
      )
      const latest = tx
        .select({
          id: messages.id,
          message: messages.message,
          createdAt: messages.createdAt,
          senderId: messages.senderId,
        })
        .from(messages)
        .where(eq(messages.requestId, requests.id))
        .orderBy(desc(messages.id))
        .limit(1)
        .as('latest')
      const unread = tx
        .select({ total: count() })
        .from(messages)
        .where(
          and(
            eq(messages.requestId, requests.id),
            isNull(messages.readAt),
            staff
              ? eq(messages.senderId, requests.applicantId)
              : ne(messages.senderId, requests.applicantId),
          ),
        )
      const readThrough = tx
        .select({ id: max(messages.id) })
        .from(messages)
        .where(
          and(
            eq(messages.requestId, requests.id),
            staff ? ne(messages.senderId, requests.applicantId) : eq(messages.senderId, actor.id),
            isNotNull(messages.readAt),
          ),
        )
      const match = and(
        visible,
        page.q
          ? sql`strpos(lower(concat_ws(' ',${animals.name},${latest.message},${staff ? sql`coalesce(${users.displayName},${users.email})` : sql`'포근 동물보호센터'`})),lower(${page.q}))>0`
          : undefined,
      )
      const items = await tx
        .select({
          id: requests.id,
          animalId: animals.id,
          animalName: animals.name,
          status: requests.status,
          contact: staff
            ? sql<string>`coalesce(${users.displayName}, ${users.email})`
            : sql<string>`'포근 동물보호센터'`,
          lastMessage: latest.message,
          lastId: latest.id,
          ...(staff
            ? {
                applicantId: requests.applicantId,
                handler: { email: handler.email, displayName: handler.displayName },
                canManage: sql<boolean>`${canManage}`,
                lastFromApplicant: eq(latest.senderId, requests.applicantId),
              }
            : {}),
          updatedAt: latest.createdAt,
          unread: sql<number>`(${unread})`.mapWith(Number),
          readThrough: sql<number>`coalesce((${readThrough}),0)`.mapWith(Number),
        })
        .from(requests)
        .innerJoin(animals, eq(requests.animalId, animals.id))
        .innerJoin(users, eq(requests.applicantId, users.id))
        .leftJoin(handler, eq(handler.id, requests.handledBy))
        .innerJoinLateral(latest, sql`true`)
        .where(match)
        .orderBy(desc(latest.id))
        .limit(page.size)
        .offset(page.offset)
      const countRooms = tx.select({ total: count() }).from(requests)
      const [row] = page.q
        ? await countRooms
            .innerJoin(animals, eq(requests.animalId, animals.id))
            .innerJoin(users, eq(requests.applicantId, users.id))
            .innerJoinLateral(latest, sql`true`)
            .where(match)
        : await countRooms.where(visible)
      return pageResult(items, row.total, page)
    })
  }

  check(id: string, actor: Principal, signal: AbortSignal) {
    return this.database.transaction(signal, (tx) => room(tx, id, actor, 'view'))
  }

  close(id: string, actor: Principal, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const current = await room(tx, id, actor, 'write')
      if (!current.staff) throw new ApplicationError('FORBIDDEN')
      if (current.status !== 'ANSWERED') throw new DomainError('CONFLICT')
      await tx
        .update(requests)
        .set({ status: 'CLOSED', handledBy: actor.id, resolvedAt: new Date() })
        .where(eq(requests.id, id))
      await tx.insert(requestEvents).values({ requestId: id, actorId: actor.id, status: 'CLOSED' })
      return current.applicantId
    })
  }

  history(
    id: string,
    actor: Principal,
    after: number,
    size: number,
    signal: AbortSignal,
    before?: number,
  ) {
    return this.database.transaction(signal, async (tx) => {
      const { greetingId } = await room(tx, id, actor, 'view')
      // Keep the greeting separate from messages, cursors and read receipts.
      const greeting = after === 0 && greetingId ? await greetingVersion(tx, greetingId) : null
      const rows = await tx
        .select()
        .from(messages)
        .where(
          and(
            eq(messages.requestId, id),
            before !== undefined
              ? before
                ? sql`${messages.id} < ${before}`
                : undefined
              : gt(messages.id, after),
          ),
        )
        .orderBy(before === undefined ? asc(messages.id) : desc(messages.id))
        .limit(size + 1)
      const items = rows.slice(0, size)
      if (before !== undefined) items.reverse()
      return { greeting, items, hasMore: rows.length > size, nextAfter: items.at(-1)?.id ?? after }
    })
  }

  send(
    id: string,
    actor: Principal,
    input: { message: string; clientId?: string },
    signal: AbortSignal,
  ) {
    return this.database.transaction(signal, (tx) => this.append(tx, id, actor, input))
  }

  start(
    animalId: string,
    actor: Principal,
    input: { message: string; clientId: string; greetingId?: number },
    signal: AbortSignal,
  ) {
    return this.database.transaction(signal, async (tx) => {
      // Serialize first sends from different tabs against the same animal.
      const [animal] = await tx
        .select({ id: animals.id })
        .from(animals)
        .where(and(eq(animals.id, animalId), isNull(animals.deletedAt)))
        .for('update')
      if (!animal) throw new ApplicationError('NOT_FOUND')
      const [owner] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, actor.id), isNull(users.withdrawnAt), isNull(users.suspendedAt)))
        .for('share')
      if (!owner) throw new ApplicationError('UNAUTHENTICATED')
      const [active] = await tx
        .select({ id: requests.id })
        .from(requests)
        .where(
          and(
            eq(requests.animalId, animalId),
            eq(requests.applicantId, actor.id),
            eq(requests.type, 'INQUIRY'),
            inArray(requests.status, ['PENDING', 'ANSWERED']),
          ),
        )
        .orderBy(desc(requests.createdAt), desc(requests.id))
        .limit(1)
      if (active) return this.append(tx, active.id, actor, input)
      const greeting = await greetingVersion(tx, input.greetingId)
      const [saved] = await tx
        .insert(requests)
        .values({
          animalId,
          applicantId: actor.id,
          type: 'INQUIRY',
          message: input.message,
          greetingId: greeting.id,
        })
        .returning({ id: requests.id })
      await tx
        .insert(requestEvents)
        .values({ requestId: saved.id, actorId: actor.id, status: 'PENDING' })
      return this.append(tx, saved.id, actor, input)
    })
  }

  private async append(
    tx: Transaction,
    id: string,
    actor: Principal,
    input: { message: string; clientId?: string },
  ) {
    const current = await room(tx, id, actor, 'write')
    if (current.status !== 'PENDING' && current.status !== 'ANSWERED')
      throw new DomainError('CONFLICT')
    if (input.clientId) {
      const [existing] = await tx
        .select()
        .from(messages)
        .where(
          and(
            eq(messages.requestId, id),
            eq(messages.senderId, actor.id),
            eq(messages.clientId, input.clientId),
          ),
        )
      if (existing) {
        if (existing.message !== input.message) throw new DomainError('CONFLICT')
        return { message: existing, created: false }
      }
    }
    if (current.staff && current.status === 'PENDING') {
      await tx
        .update(requests)
        .set({
          handledBy: actor.id,
          status: 'ANSWERED',
          reply: input.message,
          resolvedAt: new Date(),
        })
        .where(eq(requests.id, id))
      await tx
        .insert(requestEvents)
        .values({ requestId: id, status: 'ANSWERED', actorId: actor.id, reply: input.message })
    } else if (current.staff && current.handler !== actor.id) {
      await tx.update(requests).set({ handledBy: actor.id }).where(eq(requests.id, id))
    }
    const [message] = await tx
      .insert(messages)
      .values({
        requestId: id,
        senderId: actor.id,
        message: input.message,
        clientId: input.clientId,
      })
      .returning()
    return { message, created: true, recipientId: current.staff ? current.applicantId : undefined }
  }

  read(id: string, actor: Principal, throughId: number, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const current = await room(tx, id, actor, 'write')
      const [last] = await tx
        .select({ id: messages.id })
        .from(messages)
        .where(and(eq(messages.requestId, id), eq(messages.id, throughId)))
      if (!last) throw new ApplicationError('NOT_FOUND')
      const readAt = new Date()
      const updated = await tx
        .update(messages)
        .set({ readAt })
        .where(
          and(
            eq(messages.requestId, id),
            lte(messages.id, throughId),
            current.staff
              ? eq(messages.senderId, current.applicantId)
              : ne(messages.senderId, current.applicantId),
            isNull(messages.readAt),
          ),
        )
        .returning({ id: messages.id })
      return { requestId: id, throughId, readAt, readerId: actor.id, count: updated.length }
    })
  }
}
