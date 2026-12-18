import 'reflect-metadata'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { signupCodes, users } from '../src/database/schema'
import { ResetMailer } from '../src/modules/auth/infrastructure/reset-mailer'
import { app, db, password, request, startApi } from './api-fixture'

test('production signup requires a matching, current, single-use email code', async (t) => {
  await startApi()
  const path = 'auth/signup/code'
  const email = 'adopter@example.org'
  const credentials = { email, password }
  assert.deepEqual(await request(path, 200, { email }), { required: false })
  process.env.NODE_ENV = 'production'
  delete process.env.SMTP_URL
  await request(path, 503, { email })
  await request('auth/signup', 400, credentials)
  const mailer = app.get(ResetMailer)
  t.mock.method(mailer, 'ensureConfigured', () => {})
  let code = ''
  t.mock.method(mailer, 'send', async (address: string, token: string, purpose: string) => {
    assert.equal(address, email)
    assert.equal(purpose, 'signup')
    code = token
  })
  assert.deepEqual(await request(path, 200, { email: ' Adopter@example.org ' }), { required: true })
  assert.match(code, /^[a-f0-9]{32}$/)
  await request(path, 429, { email })
  const [saved] = await db.select().from(signupCodes)
  assert.notEqual(saved.codeHash, code)
  await request('auth/signup', 400, { email: 'other@example.org', password, code })
  await db.update(signupCodes).set({ expiresAt: new Date(0) })
  await request('auth/signup', 400, { ...credentials, code })
  const expired = code
  await request(path, 200, { email })
  await request('auth/signup', 400, { ...credentials, code: expired })
  assert.equal((await db.select().from(users)).length, 0)
  await request('auth/login', 401, credentials)
  await request('auth/signup', 201, { ...credentials, code })
  assert.equal((await db.select().from(signupCodes)).length, 0)
  await request('auth/signup', 400, { ...credentials, code })
  await request('auth/login', 200, credentials)
})
