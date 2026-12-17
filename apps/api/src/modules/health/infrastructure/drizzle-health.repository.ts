import { Injectable } from '@nestjs/common'
import { sql } from 'drizzle-orm'
import { InfrastructureError } from '../../../common/errors/app-error'
import { DatabaseService } from '../../../database/database.service'
import type { HealthRepository } from '../domain/health.repository'

@Injectable()
export class DrizzleHealthRepository implements HealthRepository {
  constructor(private readonly database: DatabaseService) {}

  async checkConnection(signal: AbortSignal) {
    try {
      await this.database.transaction(signal, async (tx) => {
        await tx.execute(sql`select 1`)
      })
    } catch (cause) {
      signal.throwIfAborted()
      throw new InfrastructureError('DEPENDENCY_UNAVAILABLE', { cause })
    }
  }
}
