import { Injectable } from '@nestjs/common'
import { sql, and, count, desc, eq, or, inArray, isNull } from 'drizzle-orm'
import { ApplicationError, DomainError } from '../../../common/errors/app-error'
import { DatabaseService, type Transaction } from '../../../database/database.service'
import {
  animalRequests as requests,
  animals,
  users,
  requestEvents,
  chatMessages,
} from '../../../database/schema'
import { ChatHub } from '../application/chat-hub'
import { greetingVersion } from './chat-greeting'
import type {
  Decision,
  RequestFilter,
  RequestRecord,
  RequestRepository,
  Submission,
} from '../domain/request.repository'

const fields = {
  id: requests.id,
  animalId: requests.animalId,
  applicantId: requests.applicantId,
  type: requests.type,
  message: requests.message,
  status: requests.status,
  stage: requests.stage,
  visitAt: requests.visitAt,
  reply: requests.reply,
  createdAt: requests.createdAt,
  resolvedAt: requests.resolvedAt,
}

function view(tx: Transaction, staff = false) {
  return tx
    .select({
      ...fields,
      ...(staff ? { memo: requests.memo } : {}),
      animalName: animals.name,
      species: animals.species,
      applicantEmail: users.email,
    })
    .from(requests)
    .innerJoin(animals, eq(animals.id, requests.animalId))
    .innerJoin(users, eq(users.id, requests.applicantId))
}

function conditions(filter: RequestFilter) {
  return and(
    filter.applicantId !== undefined ? eq(requests.applicantId, filter.applicantId) : undefined,
    filter.q
      ? sql`strpos(lower(concat_ws(' ', ${animals.name},${users.email})),lower(${filter.q}))>0`
      : undefined,
    filter.animalId !== undefined ? eq(requests.animalId, filter.animalId) : undefined,
    filter.type !== undefined ? eq(requests.type, filter.type) : undefined,
    filter.status !== undefined ? eq(requests.status, filter.status) : undefined,
  )
}

// Take the same lock before checking availability, approving, or closing other applications.
async function lockAnimal(tx: Transaction, animalId: string) {
  const [animal] = await tx
    .select({ id: animals.id })
    .from(animals)
    .where(and(eq(animals.id, animalId), isNull(animals.deletedAt)))
    .for('update')
  if (!animal) throw new ApplicationError('NOT_FOUND')
}

@Injectable()
export class DrizzleRequestRepository implements RequestRepository {
  constructor(
    private readonly database: DatabaseService,
    private readonly hub: ChatHub,
  ) {}

  async submit(input: Submission & { animalId: string; applicantId: string }, signal: AbortSignal) {
    const result = await this.database.transaction(signal, async (tx) => {
      const { animalId, applicantId, type, message } = input
      await lockAnimal(tx, animalId)
      const [owner] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, applicantId), isNull(users.withdrawnAt), isNull(users.suspendedAt)))
        .for('share')
      if (!owner) throw new ApplicationError('UNAUTHENTICATED')
      const duplicate = and(
        eq(requests.applicantId, applicantId),
        type === 'INQUIRY'
          ? inArray(requests.status, ['PENDING', 'ANSWERED'])
          : eq(requests.status, 'PENDING'),
      )
      const [conflict] = await tx
        .select({ status: requests.status })
        .from(requests)
        .where(
          and(
            eq(requests.animalId, animalId),
            eq(requests.type, type),
            or(
              duplicate,
              type === 'ADOPTION' ? inArray(requests.status, ['APPROVED', 'COMPLETED']) : undefined,
            ),
          ),
        )
        .limit(1)
      if (type === 'ADOPTION' && conflict?.status === 'PENDING')
        throw new DomainError('DUPLICATE_ADOPTION')
      if (conflict) throw new DomainError('CONFLICT')
      const greetingId = type === 'INQUIRY' ? (await greetingVersion(tx)).id : null
      const [saved] = await tx
        .insert(requests)
        .values({ ...input, greetingId })
        .returning(fields)
      await tx
        .insert(requestEvents)
        .values({ requestId: saved.id, status: 'PENDING', actorId: applicantId })
      if (type === 'INQUIRY')
        await tx
          .insert(chatMessages)
          .values({ requestId: saved.id, senderId: applicantId, message })
      return saved
    })
    if (input.type === 'INQUIRY') this.hub.staffChanged()
    return result
  }

  list(filter: RequestFilter, offset: number, size: number, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const where = conditions(filter)
      const items = await view(tx, !filter.applicantId)
        .where(where)
        .orderBy(desc(requests.createdAt), desc(requests.id))
        .limit(size)
        .offset(offset)
      const [row] = await tx
        .select({ total: count() })
        .from(requests)
        .innerJoin(animals, eq(animals.id, requests.animalId))
        .innerJoin(users, eq(users.id, requests.applicantId))
        .where(where)
      return { items, total: row.total }
    })
  }

  find(id: string, applicantId: string | undefined, signal: AbortSignal) {
    return this.database.transaction(signal, async (tx) => {
      const [request] = await view(tx, applicantId === undefined).where(
        and(eq(requests.id, id), conditions({ applicantId })),
      )
      return request
    })
  }

  async resolve(
    request: RequestRecord,
    resolution: Decision,
    handledBy: string | null,
    signal: AbortSignal,
  ) {
    const { updated, message, recipients } = await this.database.transaction(signal, async (tx) => {
      const { id, animalId } = request
      const recipients = [request.applicantId]
      const revoke =
        resolution.status === 'CANCELLED' && (handledBy !== null || request.status === 'APPROVED')
      const required = resolution.status === 'COMPLETED' || revoke ? 'APPROVED' : 'PENDING'
      if (request.status !== required) throw new DomainError('CONFLICT')
      await lockAnimal(tx, animalId)
      const resolvedAt = new Date()
      const [updated] = await tx
        .update(requests)
        .set({
          status: resolution.status,
          reply: resolution.reply ?? (resolution.status === 'COMPLETED' ? request.reply : null),
          stage: null,
          visitAt: null,
          handledBy,
          resolvedAt,
        })
        .where(and(eq(requests.id, id), eq(requests.status, required)))
        .returning(fields)
      if (!updated) throw new DomainError('CONFLICT')
      await tx.insert(requestEvents).values({
        requestId: id,
        status: updated.status,
        reply: resolution.reply ?? null,
        actorId: handledBy ?? request.applicantId,
        createdAt: resolvedAt,
      })
      if (resolution.status === 'APPROVED') {
        const closed = await tx
          .update(requests)
          .set({ status: 'CLOSED', resolvedAt, stage: null, visitAt: null, reply: null })
          .where(
            and(
              eq(requests.animalId, animalId),
              eq(requests.type, 'ADOPTION'),
              eq(requests.status, 'PENDING'),
            ),
          )
          .returning({ id: requests.id, applicantId: requests.applicantId })
        recipients.push(...closed.map((r) => r.applicantId))
        if (closed.length)
          await tx.insert(requestEvents).values(
            closed.map((row) => ({
              requestId: row.id,
              status: 'CLOSED' as const,
              createdAt: resolvedAt,
            })),
          )
      }
      if (updated.status === 'ANSWERED' && updated.reply && handledBy) {
        const [message] = await tx
          .insert(chatMessages)
          .values({ requestId: id, senderId: handledBy, message: updated.reply })
          .returning()
        return { updated, message, recipients }
      }
      return { updated, message: null, recipients }
    })
    if (updated.type === 'INQUIRY' && updated.status === 'CANCELLED')
      this.hub.publish(updated.id, 'chat:closed', {})
    if (message) {
      this.hub.publish(message.requestId, 'chat:message', message)
    }
    for (const member of recipients) this.hub.inboxChanged(member)
    return updated
  }
}
