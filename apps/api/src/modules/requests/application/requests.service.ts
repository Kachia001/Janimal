import { Inject, Injectable } from '@nestjs/common'
import type { Principal } from '../../../common/access.guard'
import { ApplicationError, DomainError } from '../../../common/errors/app-error'
import { pageResult, type PageQuery } from '../../../common/pagination'
import {
  REQUEST_REPOSITORY,
  type Decision,
  type RequestFilter,
  type RequestRepository,
  type Submission,
} from '../domain/request.repository'

@Injectable()
export class RequestsService {
  constructor(@Inject(REQUEST_REPOSITORY) private readonly repository: RequestRepository) {}

  submit(animalId: string, applicantId: string, input: Submission, signal: AbortSignal) {
    return this.repository.submit(
      { animalId, applicantId, type: input.type, message: input.message },
      signal,
    )
  }

  async list(
    query: PageQuery & RequestFilter,
    applicantId: string | undefined,
    signal: AbortSignal,
  ) {
    const { animalId, type, status, offset, size } = query
    const { items, total } = await this.repository.list(
      { animalId, type, status, applicantId, q: query.q },
      offset,
      size,
      signal,
    )
    return pageResult(items, total, query)
  }

  async detail(id: string, actor: Principal, signal: AbortSignal) {
    const isAdmin = actor.role === 'ADMIN' || actor.role === 'SUPER_ADMIN'
    return this.find(id, isAdmin ? undefined : actor.id, signal)
  }

  async cancel(id: string, applicantId: string, signal: AbortSignal, reply?: string) {
    const request = await this.find(id, applicantId, signal)
    if (request.status === 'APPROVED' && !reply) throw new ApplicationError('BAD_REQUEST')
    return this.repository.resolve(request, { status: 'CANCELLED', reply }, null, signal)
  }

  async review(id: string, adminId: string, decision: Decision, signal: AbortSignal) {
    const request = await this.find(id, undefined, signal)
    if (request.applicantId === adminId) throw new ApplicationError('FORBIDDEN')
    if ((request.type === 'INQUIRY') !== (decision.status === 'ANSWERED'))
      throw new DomainError('CONFLICT')
    return this.repository.resolve(request, decision, adminId, signal)
  }

  private async find(id: string, applicantId: string | undefined, signal: AbortSignal) {
    const request = await this.repository.find(id, applicantId, signal)
    if (!request) throw new ApplicationError('NOT_FOUND')
    return request
  }
}
