import { Injectable } from '@nestjs/common'
import { and, asc, count, desc, eq, inArray, isNull, ne, or, isNotNull } from 'drizzle-orm'
import { ApplicationError, DomainError } from '../../../common/errors/app-error'
import type { Principal } from '../../../common/access.guard'
import { DatabaseService } from '../../../database/database.service'
import {
  animals,
  animalRequests as requests,
  requestEvents as events,
  users,
} from '../../../database/schema'

const notifiable = or(ne(events.status, 'PENDING'), isNotNull(events.stage))
const eventFields = {
  id: events.id,
  requestId: events.requestId,
  status: events.status,
  stage: events.stage,
  visitAt: events.visitAt,
  reply: events.reply,
  createdAt: events.createdAt,
}

@Injectable()
export class ActivityRepository {
  constructor(private readonly db: DatabaseService) {}

  memo(id: string, memo: string, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const [row] = await tx
        .update(requests)
        .set({ memo: memo || null })
        .where(and(eq(requests.type, 'ADOPTION'), eq(requests.id, id)))
        .returning({ memo: requests.memo })
      if (!row) throw new ApplicationError('NOT_FOUND')
      return row
    })
  }

  schedule(
    id: string,
    actor: Principal,
    input: { stage: 'REVIEW' | 'VISIT'; visitAt?: string; reply?: string },
    signal: AbortSignal,
  ) {
    return this.db.transaction(signal, async (tx) => {
      const { stage, reply } = input
      const visitAt = input.visitAt ? new Date(input.visitAt) : null
      if (stage === 'VISIT' ? !visitAt || !(visitAt.getTime() > Date.now()) : !!visitAt)
        throw new ApplicationError('BAD_REQUEST')
      const [row] = await tx
        .update(requests)
        .set({ stage, visitAt, reply: reply ?? null, handledBy: actor.id })
        .where(
          and(
            eq(requests.id, id),
            eq(requests.type, 'ADOPTION'),
            ne(requests.applicantId, actor.id),
            eq(requests.status, 'PENDING'),
            stage === 'REVIEW' ? isNull(requests.stage) : undefined,
          ),
        )
        .returning({ applicantId: requests.applicantId })
      if (!row) throw new DomainError('CONFLICT')
      await tx
        .insert(events)
        .values({ requestId: id, actorId: actor.id, status: 'PENDING', stage, visitAt, reply })
      return row
    })
  }

  history(id: string, actor: Principal, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const [owner] = await tx
        .select({ id: requests.applicantId })
        .from(requests)
        .where(eq(requests.id, id))
      if (!owner || (actor.role === 'USER' && owner.id !== actor.id))
        throw new ApplicationError('NOT_FOUND')
      return tx
        .select({ ...eventFields, ...(actor.role === 'USER' ? {} : { actorId: events.actorId }) })
        .from(events)
        .where(eq(events.requestId, id))
        .orderBy(asc(events.id))
    })
  }

  notifications(userId: string, offset: number, size: number, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const where = and(eq(requests.applicantId, userId), notifiable)
      const items = await tx
        .select({
          ...eventFields,
          readAt: events.readAt,
          animalId: requests.animalId,
          type: requests.type,
          animalName: animals.name,
        })
        .from(events)
        .innerJoin(requests, eq(requests.id, events.requestId))
        .innerJoin(animals, eq(animals.id, requests.animalId))
        .where(where)
        .orderBy(desc(events.id))
        .limit(size)
        .offset(offset)
      const [row] = await tx
        .select({ total: count(), read: count(events.readAt) })
        .from(events)
        .innerJoin(requests, eq(requests.id, events.requestId))
        .where(where)
      return { items, total: row.total, unread: row.total - row.read }
    })
  }

  read(userId: string, id: number | undefined, signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const own = tx
        .select({ id: requests.id })
        .from(requests)
        .where(eq(requests.applicantId, userId))
      const where = and(
        inArray(events.requestId, own),
        notifiable,
        id === undefined ? undefined : eq(events.id, id),
      )
      const changed = await tx
        .update(events)
        .set({ readAt: new Date() })
        .where(and(where, isNull(events.readAt)))
        .returning({ id: events.id })
      if (id !== undefined && !changed.length) {
        const [existing] = await tx.select({ id: events.id }).from(events).where(where)
        if (!existing) throw new ApplicationError('NOT_FOUND')
      }
      return { changed: changed.length }
    })
  }

  dashboard(signal: AbortSignal) {
    return this.db.transaction(signal, async (tx) => {
      const [members] = await tx
        .select({ total: count(), suspended: count(users.suspendedAt) })
        .from(users)
        .where(isNull(users.withdrawnAt))
      const [animalCount] = await tx
        .select({ total: count() })
        .from(animals)
        .where(isNull(animals.deletedAt))
      const [placed] = await tx
        .select({ total: count() })
        .from(animals)
        .innerJoin(requests, eq(requests.animalId, animals.id))
        .where(and(isNull(animals.deletedAt), inArray(requests.status, ['APPROVED', 'COMPLETED'])))
      const byStatus = await tx
        .select({ type: requests.type, status: requests.status, count: count() })
        .from(requests)
        .groupBy(requests.type, requests.status)
        .orderBy(asc(requests.type), asc(requests.status))
      return {
        members,
        animals: { total: animalCount.total, available: animalCount.total - placed.total },
        requests: { total: byStatus.reduce((sum, row) => sum + row.count, 0), byStatus },
      }
    })
  }
}
