import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { bootstrapAdmin } from '../scripts/bootstrap-admin'
import { database, password, request, startApi } from './api-fixture'

test('greetings are staff-managed, versioned per inquiry and never counted as replies', async () => {
  await startApi()
  async function account(email: string, admin = false) {
    const credentials = { email, password }
    const { id } = await request('auth/signup', 201, credentials)
    if (admin) await bootstrapAdmin(database, id)
    return (await request('auth/login', 200, credentials)).accessToken
  }
  const admin = await account('center@example.org', true)
  const user = await account('visitor@example.org')
  const get = (path: string, token = user) => request(path, 200, undefined, token, 'GET')
  const update = (message: string, status = 200, token = admin) =>
    request('admin/chats/greeting', status, { message }, token, 'PATCH')
  const original = await get('chats/greeting')
  assert.equal(original.message, '안녕하세요. 포근 동물보호센터입니다.\n무엇을 도와드릴까요?')
  await update('권한 없음', 403, user)
  await update(' \n ', 400)
  await update('가'.repeat(501), 400)
  const custom = await update('  포근입니다!\n무엇이 궁금하신가요?  ')
  assert.equal(custom.message, '포근입니다!\n무엇이 궁금하신가요?')
  assert.deepEqual(await get('chats/greeting'), custom)
  assert.equal((await get('admin/chats', admin)).total, 0)
  const pet = await request('animals', 201, { species: '개', name: '보리' }, admin)
  const path = 'animals/' + pet.id
  const start = (greetingId?: number) =>
    request(
      path + '/chat',
      201,
      { clientId: randomUUID(), message: '산책해도 될까요?', greetingId },
      user,
    )
  const first = await start(original.id)
  const messages = 'requests/' + first.requestId + '/messages'
  assert.deepEqual((await get(messages)).greeting, original)
  assert.equal((await get(messages + '?after=' + first.id)).greeting, null)
  assert.equal((await get('admin/chats', admin)).items[0].unread, 1)
  assert.equal((await get('chats')).items[0].unread, 0)
  assert.equal((await get('chats')).items[0].status, 'PENDING')
  assert.equal((await start()).requestId, first.requestId)
  assert.deepEqual((await get(messages, admin)).greeting, original)
  await request('requests/' + first.requestId + '/cancel', 200, {}, user, 'PATCH')
  const next = await start()
  await update('새 인사말')
  assert.deepEqual((await get('requests/' + next.requestId + '/messages')).greeting, custom)
  await request(path + '/requests', 409, { type: 'INQUIRY', message: '방문 문의' }, user)
  const secondPet = await request('animals', 201, { name: '두리', species: '개' }, admin)
  const legacy = await request(
    'animals/' + secondPet.id + '/requests',
    201,
    { type: 'INQUIRY', message: '방문 문의' },
    user,
  )
  assert.equal((await get('requests/' + legacy.id + '/messages')).greeting.message, '새 인사말')

  assert.equal((await get('chats/unread')).unread, 0)
  const nextMessages = 'requests/' + next.requestId + '/messages'
  const reply = await request(nextMessages, 201, { message: '안녕하세요' }, admin)
  await request(nextMessages, 201, { message: '산책 가능합니다.' }, admin)
  await request('requests/' + legacy.id + '/messages', 201, { message: '방문 가능합니다.' }, admin)
  assert.equal((await get('chats/unread')).unread, 3)
  await request(nextMessages + '/read', 200, { throughId: reply.id }, user, 'PATCH')
  assert.equal((await get('chats/unread')).unread, 2)
})
