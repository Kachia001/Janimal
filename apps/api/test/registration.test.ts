import 'reflect-metadata'
import assert from 'node:assert/strict'
import crypto, { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { before, test } from 'node:test'
import { eq } from 'drizzle-orm'
import { bootstrapAdmin } from '../scripts/bootstrap-admin'
import { animals, sessions, users } from '../src/database/schema'
import { AnimalImages } from '../src/modules/animals/infrastructure/animal-images'
import { hashPassword } from '../src/modules/auth/application/password'
import { app, base, database, db, password, pepper, request, startApi } from './api-fixture'

before(startApi)

test('signup enforces USER, unique normalized emails, per-user salts and a separate pepper', async () => {
  const credentials = { email: 'Test@example.org', password }
  await request('auth/signup', 400, { ...credentials, role: 'SUPER_ADMIN' })
  await request('auth/signup', 400, { ...credentials, password: 'short' })
  delete process.env.PASSWORD_PEPPER
  try {
    await request('auth/signup', 503, credentials)
  } finally {
    process.env.PASSWORD_PEPPER = pepper
  }
  const account = await request('auth/signup', 201, credentials)
  assert.equal(account.role, 'USER')
  assert.equal(account.email, 'test@example.org')
  await request('auth/signup', 409, { ...credentials, email: ' test@example.org ' })
  await request('auth/signup', 201, { ...credentials, email: 'another@example.org' })
  const rows = await db.select().from(users)
  assert.equal(rows.length, 2)
  assert.notEqual(rows[0].passwordHash, rows[1].passwordHash)
  for (const row of rows) {
    assert.match(row.passwordHash, /^\$argon2id\$/)
    assert.ok(!row.passwordHash.includes(password) && !row.passwordHash.includes(pepper))
  }
  process.env.PASSWORD_PEPPER = randomBytes(32).toString('hex')
  try {
    await request('auth/login', 401, credentials)
  } finally {
    process.env.PASSWORD_PEPPER = pepper
  }
  await request('auth/login', 401, { ...credentials, password: password + 'x' })
  const { accessToken } = await request('auth/login', 200, credentials)
  const [session] = await db.select().from(sessions)
  assert.notEqual(session.tokenHash, accessToken)
  assert.deepEqual(await request('auth/me', 200, undefined, accessToken, 'GET'), account)
  await request('auth/logout', 200, {}, accessToken)
  await request('auth/me', 401, undefined, accessToken, 'GET')
})

test('only a configured demo USER can sign in with an existing nine-character password', async () => {
  const email = 'trial@example.org'
  const short = randomBytes(5).toString('hex').slice(0, 9)
  const credentials = { email, password: short }
  const previous = process.env.DEMO_USER_EMAIL
  try {
    delete process.env.DEMO_USER_EMAIL
    await db.insert(users).values({ email, passwordHash: await hashPassword(short) })
    await request('auth/login', 400, credentials)
    process.env.DEMO_USER_EMAIL = email
    await request('auth/signup', 400, credentials)
    await request('auth/login', 400, { ...credentials, email: 'other@example.org' })
    await request('auth/login', 401, { email, password: 'incorrect' })
    const { accessToken } = await request('auth/login', 200, credentials)
    await request('auth/logout', 200, {}, accessToken)
    await db.update(users).set({ role: 'ADMIN' }).where(eq(users.email, email))
    await request('auth/login', 401, credentials)
  } finally {
    if (previous === undefined) delete process.env.DEMO_USER_EMAIL
    else process.env.DEMO_USER_EMAIL = previous
  }
})

test('preset selection uses the entire group and rejects untrusted paths', async (t) => {
  const images = app.get(AnimalImages)
  const roll = t.mock.method(crypto, 'randomInt', () => 0)
  const first = await images.pick('강아지')
  roll.mock.mockImplementation((max: number) => max - 1)
  const last = await images.pick('DOG')
  assert.notEqual(first, last)
  assert.match(first, /^dog-\d+\.webp$/)
  assert.match(last, /^dog-\d+\.webp$/)
  await assert.rejects(images.read('../dog-1.webp', new AbortController().signal), {
    code: 'NOT_FOUND',
  })
})

test('roles apply immediately and each animal keeps its randomly assigned preset', async () => {
  const owner = { email: 'owner@example.org', password }
  const employee = { email: 'staff@example.org', password }
  const root = await request('auth/signup', 201, owner)
  const staff = await request('auth/signup', 201, employee)
  assert.deepEqual(await bootstrapAdmin(database, root.id), { id: root.id })
  await assert.rejects(bootstrapAdmin(database, staff.id), /already exists/)
  const superToken = (await request('auth/login', 200, owner)).accessToken
  const token = (await request('auth/login', 200, employee)).accessToken
  const rolePath = 'auth/users/' + staff.id + '/role'
  const animal = { name: '보리', species: '개' }
  await request('animals', 401, animal)
  await request('animals', 403, animal, token)
  await request(rolePath, 403, { role: 'ADMIN' }, token, 'PATCH')
  await request(rolePath, 400, { role: 'SUPER_ADMIN' }, superToken, 'PATCH')
  await request('auth/users/' + root.id + '/role', 404, { role: 'USER' }, superToken, 'PATCH')
  await request(rolePath, 200, { role: 'ADMIN' }, superToken, 'PATCH')
  await request(rolePath, 403, { role: 'USER' }, token, 'PATCH')
  await request('animals', 400, { ...animal, createdBy: root.id }, token)
  await request('animals', 400, { ...animal, ageMonths: -1 }, token)
  await request('animals', 400, { ...animal, imageName: 'dog-1.webp' }, token)
  const form = new FormData()
  form.set('name', '보리')
  form.set('species', '개')
  form.set('image', new Blob(['upload']), 'file.jpg')
  await request('animals', 400, form, token)
  form.delete('image')
  const dog = await request('animals', 201, form, superToken)
  assert.equal(dog.imageUrl, '/api/animals/' + dog.id + '/image')
  for (const [species, group] of [
    ['개', 'dog'],
    ['고양이', 'cat'],
    ['rabbit', 'rabbit'],
    ['햄스터', 'other'],
  ]) {
    const saved = await request('animals', 201, { name: ' 보리 ', species, ageMonths: 6 }, token)
    const [row] = await db.select().from(animals).where(eq(animals.id, saved.id))
    assert.equal(row.name, '보리')
    assert.equal(row.createdBy, staff.id)
    assert.equal(row.ageMonths, 6)
    assert.equal(row.sex, 'UNKNOWN')
    assert.ok(row.imageName?.startsWith(group + '-'))
    const expected = await readFile(join(__dirname, '../assets/animals', row.imageName!))
    assert.equal(expected.toString('ascii', 8, 12), 'WEBP')
    for (let i = 0; i < 2; i++) {
      const response = await fetch(base + saved.imageUrl)
      assert.equal(response.status, 200)
      assert.equal(response.headers.get('content-type'), 'image/webp')
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected)
    }
  }
  await request(rolePath, 200, { role: 'USER' }, superToken, 'PATCH')
  await request('animals', 403, animal, token)
  await db.update(sessions).set({ expiresAt: new Date(0) })
  await request('animals', 401, animal, superToken)
})
