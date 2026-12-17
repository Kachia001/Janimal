import { desc, eq } from 'drizzle-orm'
import { ApplicationError } from '../../../common/errors/app-error'
import type { Transaction } from '../../../database/database.service'
import { chatGreetings } from '../../../database/schema'

export async function greetingVersion(tx: Transaction, id?: number) {
  const [greeting] = await tx
    .select()
    .from(chatGreetings)
    .where(id === undefined ? undefined : eq(chatGreetings.id, id))
    .orderBy(desc(chatGreetings.id))
    .limit(1)
  if (!greeting) throw new ApplicationError('NOT_FOUND')
  return greeting
}
