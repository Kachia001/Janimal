import { Injectable, type OnModuleDestroy } from '@nestjs/common'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { readSecret } from '../common/environment'
import { InfrastructureError } from '../common/errors/app-error'
import * as schema from './schema'

function createDatabase() {
  const url = readSecret('DATABASE_URL')
  if (!url) {
    throw new InfrastructureError('DEPENDENCY_UNAVAILABLE')
  }

  const client = postgres(url, {
    // Supabase's transaction pooler cannot reuse prepared statements.
    prepare: false,
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
  })

  return drizzle(client, { schema })
}

type Database = ReturnType<typeof createDatabase>
type TransactionCallback = Parameters<Database['transaction']>[0]
export type Transaction = Parameters<TransactionCallback>[0]

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private connection?: Database

  get db() {
    this.connection ??= createDatabase()
    return this.connection
  }

  async transaction<T>(signal: AbortSignal, work: (tx: Transaction) => Promise<T>): Promise<T> {
    signal.throwIfAborted()
    return this.db.transaction(async (tx) => {
      signal.throwIfAborted()
      await tx.execute(sql`set local statement_timeout = '5s'`)
      signal.throwIfAborted()
      const result = await work(tx)
      signal.throwIfAborted()
      return result
    })
  }

  async onModuleDestroy() {
    await this.connection?.$client.end({ timeout: 5 })
  }
}
