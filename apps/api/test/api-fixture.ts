import 'reflect-metadata'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { after } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { AppModule } from '../src/app.module'
import { configureApi } from '../src/configure-api'
import { DatabaseService } from '../src/database/database.service'

const client = new PGlite()
const db = drizzle(client)
const database = Object.defineProperty(new DatabaseService(), 'db', { value: db })
const pepper = randomBytes(32).toString('hex')
const password = '동물보호센터 테스트 비밀번호'
let app: INestApplication
let base: string

export async function startApi() {
  process.env.NODE_ENV = 'test'
  process.env.PASSWORD_PEPPER = pepper
  process.env.SWAGGER_ENABLED = 'true'
  delete process.env.DATABASE_URL
  await migrate(db, { migrationsFolder: join(__dirname, '../drizzle') })
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(DatabaseService)
    .useValue(database)
    .compile()
  app = module.createNestApplication({ logger: false })
  configureApi(app)
  await app.listen(0, '127.0.0.1')
  base = await app.getUrl()
}

after(async () => {
  await app?.close()
  await client.close()
})

export async function request(
  path: string,
  status: number,
  data?: object,
  token?: string,
  method = 'POST',
) {
  const headers = new Headers()
  if (token) headers.set('Authorization', 'Bearer ' + token)
  if (data && !(data instanceof FormData)) headers.set('Content-Type', 'application/json')
  const response = await fetch(base + '/api/' + path, {
    method,
    headers,
    body: data instanceof FormData ? data : JSON.stringify(data),
  })
  const body = await response.json()
  assert.equal(response.status, status, JSON.stringify(body))
  assert.equal(body.requestId, response.headers.get('x-request-id'))
  assert.doesNotMatch(
    JSON.stringify(body),
    /passwordHash|password_hash|동물보호센터 테스트 비밀번호/,
  )
  return body.data
}

export { app, base, database, db, password, pepper }
