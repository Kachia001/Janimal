import { NestFactory } from '@nestjs/core'
import { sql } from 'drizzle-orm'
import { DatabaseModule } from '../src/database/database.module'
import { DatabaseService } from '../src/database/database.service'

async function checkDatabase() {
  const app = await NestFactory.createApplicationContext(DatabaseModule, { logger: false })
  try {
    const { db } = app.get(DatabaseService)
    await db.execute(sql`select 1`)
    console.log('PostgreSQL connection OK')
  } finally {
    await app.close()
  }
}

void checkDatabase().catch(() => {
  console.error('PostgreSQL connection failed. Check DATABASE_URL and database availability.')
  process.exitCode = 1
})
