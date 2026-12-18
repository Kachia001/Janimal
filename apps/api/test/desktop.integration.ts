import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { base, database, db, password, startApi, request } from './api-fixture'
import { eq } from 'drizzle-orm'
import { sessions } from '../src/database/schema'
import { bootstrapAdmin } from '../scripts/bootstrap-admin'

test('Windows admin, detached details and incoming chat popup', async (t) => {
  await startApi()
  const admin = { email: 'admin@example.org', password }
  const applicant = { email: 'member@example.org', password }
  const { id } = await request('auth/signup', 201, admin)
  await bootstrapAdmin(database, id)
  const staff = await request('auth/login', 200, admin)
  await request('auth/signup', 201, applicant)
  const member = await request('auth/login', 200, applicant)
  const handler = { email: 'handler@example.org', password }
  const handlerUser = await request('auth/signup', 201, handler)
  await request(
    'auth/users/' + handlerUser.id + '/role',
    200,
    { role: 'ADMIN' },
    staff.accessToken,
    'PATCH',
  )
  const agent = await request('auth/login', 200, handler)
  const assigned = await request(
    'animals',
    201,
    { name: '치즈', species: '고양이' },
    staff.accessToken,
  )
  const inquiry = await request(
    'animals/' + assigned.id + '/requests',
    201,
    { type: 'INQUIRY', message: '문의합니다' },
    member.accessToken,
  )
  const path = 'requests/' + inquiry.id + '/messages'
  await request(path, 201, { message: '담당자 답변입니다' }, agent.accessToken)
  await request(path, 201, { message: '추가 문의입니다' }, member.accessToken)
  const animal = await request(
    'animals',
    201,
    { name: '모모', species: '고양이' },
    staff.accessToken,
  )
  await request(
    'animals/' + animal.id + '/requests',
    201,
    { type: 'ADOPTION', message: '입양 희망합니다' },
    member.accessToken,
  )
  const cwd = join(__dirname, '../../desktop')
  const electron = createRequire(join(cwd, 'package.json'))('electron')
  async function launch(phase: string) {
    const child = spawn(electron, ['test/smoke.cjs'], {
      cwd,
      windowsHide: true,
      stdio: 'inherit',
      env: {
        ...process.env,
        DESKTOP_API_URL: base,
        TEST_PHASE: phase,
        TEST_PASSWORD: ['remember', 'remember-both', 'opt-out'].includes(phase)
          ? password
          : undefined,
        TEST_MEMBER: member.accessToken,
        TEST_ANIMAL: animal.id,
      },
    })
    t.after(() => {
      if (child.exitCode === null) child.kill()
    })
    const [code] = await once(child, 'exit', { signal: AbortSignal.timeout(45000) })
    assert.equal(code, 0, phase)
  }
  await launch('opt-out')
  await launch('remember')
  await launch('restore')
  await launch('remember-both')
  await db.delete(sessions).where(eq(sessions.userId, id))
  await launch('revoked')
  await launch('email-only')
  const result = await request(
    'admin/chats?room=' + inquiry.id,
    200,
    undefined,
    agent.accessToken,
    'GET',
  )
  assert.equal(result.items[0].unread, 2)
})
