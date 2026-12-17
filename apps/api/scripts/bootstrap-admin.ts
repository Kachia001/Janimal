import { and, eq, isNull, sql } from 'drizzle-orm'
import { isUUID } from 'class-validator'
import { DatabaseService } from '../src/database/database.service'
import { users } from '../src/database/schema'

export async function bootstrapAdmin(database: DatabaseService, id: string) {
  if (!isUUID(id, '4')) throw new Error('Expected the UUID returned by signup.')
  return database.transaction(AbortSignal.timeout(10000), async (tx) => {
    // Serialize the first-admin check across simultaneous CLI invocations.
    await tx.execute(sql`lock table animal_protect.users in share row exclusive mode`)
    const [admin] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'SUPER_ADMIN'))
      .limit(1)
    if (admin) throw new Error('A SUPER_ADMIN already exists.')
    const [user] = await tx
      .update(users)
      .set({ role: 'SUPER_ADMIN' })
      .where(and(eq(users.id, id), isNull(users.withdrawnAt), isNull(users.suspendedAt)))
      .returning({ id: users.id })
    if (!user) throw new Error('Account not found.')
    return user
  })
}

if (require.main === module) {
  const database = new DatabaseService()
  bootstrapAdmin(database, process.argv[2] ?? '')
    .then((user) => console.log('SUPER_ADMIN:', user.id))
    .catch((error: Error) => {
      console.error(
        error.constructor === Error
          ? error.message
          : 'Could not initialize SUPER_ADMIN. Check the database.',
      )
      process.exitCode = 1
    })
    .finally(() => database.onModuleDestroy())
}
