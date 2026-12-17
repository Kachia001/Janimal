import { randomBytes } from 'node:crypto'
import { Injectable, Logger } from '@nestjs/common'
import { waitUntil } from '@vercel/functions'
import type { Principal } from '../../../common/access.guard'
import { ApplicationError } from '../../../common/errors/app-error'
import { pageResult, type PageQuery } from '../../../common/pagination'
import { MemberRepository } from '../infrastructure/member.repository'
import { ResetMailer } from '../infrastructure/reset-mailer'
import { digest } from './auth.service'
import { hashPassword, verifyPassword } from './password'

@Injectable()
export class MembersService {
  constructor(
    private readonly repository: MemberRepository,
    private readonly mailer: ResetMailer,
  ) {}

  async list(query: PageQuery & { search?: string }, signal: AbortSignal) {
    const { items, total } = await this.repository.list(
      query.offset,
      query.size,
      signal,
      query.search?.trim(),
    )
    return pageResult(items, total, query)
  }
  detail(id: string, signal: AbortSignal) {
    return this.repository.detail(id, signal)
  }
  suspend(actor: Principal, id: string, suspended: boolean, signal: AbortSignal) {
    return this.repository.suspend(actor, id, suspended, signal)
  }
  rename(id: string, name: string, signal: AbortSignal) {
    return this.repository.rename(id, name, signal)
  }

  private async verify(id: string, password: string, signal: AbortSignal) {
    const hash = await this.repository.password(id, signal)
    if (!hash || !(await verifyPassword(password, hash)))
      throw new ApplicationError('UNAUTHENTICATED')
    return hash
  }

  async change(id: string, current: string, next: string, signal: AbortSignal) {
    const previous = await this.verify(id, current, signal)
    return this.repository.changePassword(id, previous, await hashPassword(next), signal)
  }

  async withdraw(actor: Principal, password: string, signal: AbortSignal) {
    if (actor.role === 'SUPER_ADMIN') throw new ApplicationError('FORBIDDEN')
    const previous = await this.verify(actor.id, password, signal)
    return this.repository.withdraw(actor.id, previous, signal)
  }

  async forgot(email: string, signal: AbortSignal) {
    this.mailer.ensureConfigured()
    const token = randomBytes(32).toString('base64url')
    if (await this.repository.issueReset(email, digest(token), signal)) {
      // Keep SMTP latency and failures out of the public account lookup response.
      const delivery = this.mailer.send(email, token).catch(() => {
        Logger.error('Password reset delivery failed', 'ResetMailer')
      })
      if (process.env.VERCEL) waitUntil(delivery)
    }
    return { accepted: true }
  }

  async reset(token: string, next: string, signal: AbortSignal) {
    return this.repository.reset(digest(token), await hashPassword(next), signal)
  }
}
