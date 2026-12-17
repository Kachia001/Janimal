import { Inject, Injectable } from '@nestjs/common'
import { HEALTH_REPOSITORY, type HealthRepository } from '../domain/health.repository'

@Injectable()
export class HealthService {
  constructor(@Inject(HEALTH_REPOSITORY) private readonly repository: HealthRepository) {}

  check(signal: AbortSignal) {
    signal.throwIfAborted()
    return { status: 'ok' } as const
  }

  async ready(signal: AbortSignal) {
    signal.throwIfAborted()
    await this.repository.checkConnection(signal)
    return this.check(signal)
  }
}
