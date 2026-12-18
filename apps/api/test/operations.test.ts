import 'reflect-metadata'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { before, test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { io, type Socket } from 'socket.io-client'
import { bootstrapAdmin } from '../scripts/bootstrap-admin'
import { ResetMailer } from '../src/modules/auth/infrastructure/reset-mailer'
import { app, base, database, request, password, startApi } from './api-fixture'

function once(socket: Socket, event: string) {
  return new Promise<Record<string, unknown>[]>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Missing event ' + event)), 3000)
    socket.once(event, (payload) => {
      clearTimeout(timer)
      resolve([payload])
    })
  })
}

async function account(email: string) {
  const { id } = await request('auth/signup', 201, { email, password })
  const { accessToken } = await request('auth/login', 200, { email, password })
  return { id: String(id), email, token: String(accessToken) }
}

type Member = Awaited<ReturnType<typeof account>>
let owner: Member, staff: Member, member: Member, other: Member
before(async () => {
  await startApi()
  owner = await account('owner@example.org')
  await bootstrapAdmin(database, owner.id)
  staff = await account('admin@example.org')
  await request('auth/users/' + staff.id + '/role', 200, { role: 'ADMIN' }, owner.token, 'PATCH')
  member = await account('member@example.org')
  other = await account('other@example.org')
})

const get = (path: string, user: Member, status = 200) =>
  request(path, status, undefined, user.token, 'GET')
const patch = (path: string, user: Member, body: object = {}, status = 200) =>
  request(path, status, body, user.token, 'PATCH')
const animal = () =>
  request(
    'animals',
    201,
    { name: '단풍', species: '개', breed: '믹스', sex: 'FEMALE' },
    staff.token,
  )

test('member profile, staff boundaries, suspension and revocation', async () => {
  assert.equal((await patch('auth/me', member, { displayName: ' 회원 ' })).displayName, '회원')
  await patch('auth/me', member, { role: 'ADMIN' }, 400)
  await get('admin/users', member, 403)
  const page = await get('admin/users?size=2', staff)
  assert.equal(page.items.length, 2)
  assert.equal(page.total, 4)
  const found = await get('admin/users?search=' + encodeURIComponent(' 회원 '), staff)
  assert.equal(found.total, 1)
  assert.equal(found.items[0].id, member.id)
  assert.equal((await get('admin/users?search=MEMBER%40', staff)).total, 1)
  assert.equal((await get('admin/users?search=%25', staff)).total, 0)
  await get('admin/users?search=' + 'a'.repeat(255), staff, 400)
  assert.equal((await get('admin/users/' + member.id, staff)).displayName, '회원')
  for (const id of [staff.id, owner.id])
    await patch('admin/users/' + id + '/suspension', staff, { suspended: true }, 403)
  const path = 'admin/users/' + other.id + '/suspension'
  await patch(path, staff, { suspended: true })
  await get('auth/me', other, 401)
  await request('auth/login', 401, { email: other.email, password })
  await patch(path, staff, { suspended: false })
  await get('auth/me', other, 401)
  other.token = (await request('auth/login', 200, { email: other.email, password })).accessToken
})

test('password changes and one-use recovery invalidate all sessions; withdrawal anonymizes the account', async (t) => {
  const user = await account('recover@example.org')
  const next = password + '!'
  await patch('auth/password', user, { currentPassword: next, newPassword: next }, 401)
  await patch('auth/password', user, { currentPassword: password, newPassword: next })
  await get('auth/me', user, 401)
  user.token = (await request('auth/login', 200, { email: user.email, password: next })).accessToken
  const mailer = app.get(ResetMailer)
  t.mock.method(mailer, 'ensureConfigured', () => {})
  const outbox: string[] = []
  t.mock.method(mailer, 'send', async (_email: string, token: string) => {
    outbox.push(token)
  })
  const forgot = 'auth/password/forgot'
  const missing = await request(forgot, 202, { email: 'missing@example.org' })
  assert.deepEqual(await request(forgot, 202, { email: user.email }), missing)
  assert.equal(outbox.length, 1)
  assert.ok(!JSON.stringify(missing).includes(outbox[0]))
  const reset = { token: outbox[0], newPassword: password + '!!' }
  await request('auth/password/reset', 200, reset)
  await request('auth/password/reset', 400, reset)
  await get('auth/me', user, 401)
  user.token = (
    await request('auth/login', 200, { email: user.email, password: reset.newPassword })
  ).accessToken
  await request('auth/me', 403, { currentPassword: password }, owner.token, 'DELETE')
  await request('auth/me', 200, { currentPassword: reset.newPassword }, user.token, 'DELETE')
  await get('auth/me', user, 401)
  await get('admin/users/' + user.id, staff, 404)
  await request('auth/login', 401, { email: user.email, password: reset.newPassword })
})

test('animal filtering, editing, soft deletion and protected historical records', async () => {
  const { id } = await animal()
  const path = 'animals/' + id
  await patch(path, member, { name: '이름' }, 403)
  await patch(path, staff, {}, 400)
  await patch(path, staff, { name: null }, 400)
  const updated = await patch(path, staff, { name: '코코', species: '고양이' })
  assert.equal(updated.name, '코코')
  const page = await get('animals?q=코코&species=고양이&sex=FEMALE&available=true', member)
  assert.equal(page.total, 1)
  await request(path, 403, undefined, member.token, 'DELETE')
  await request(path, 200, undefined, staff.token, 'DELETE')
  await get(path, member, 404)
  await get(path + '/image', member, 404)
  await request(path + '/requests', 404, { type: 'INQUIRY', message: '문의' }, member.token)
})

test('adoption handover, history, notices, dashboard and closed applications', async () => {
  const { id } = await animal()
  const path = 'animals/' + id
  const apply = { type: 'ADOPTION', message: '신청합니다' }
  const saved = await request(path + '/requests', 201, apply, member.token)
  await request(path + '/requests', 201, apply, other.token)
  const review = 'admin/requests/' + saved.id
  const history = 'requests/' + saved.id + '/history'
  await get(history, other, 404)
  await patch(review, staff, { status: 'COMPLETED' }, 409)
  await request(path, 409, undefined, owner.token, 'DELETE')
  await request('auth/me', 409, { currentPassword: password }, member.token, 'DELETE')
  await patch(review, staff, { status: 'APPROVED', reply: '승인' })
  await patch(review, owner, { status: 'COMPLETED', reply: '인도 완료' })
  await patch(review, staff, { status: 'COMPLETED' }, 409)
  await request(path + '/requests', 409, apply, other.token)
  assert.equal((await get(path, member)).adoptionAvailable, false)
  assert.equal((await get('animals?available=false', member)).total, 1)
  const rows = await get(history, member)
  assert.deepEqual(
    rows.map((x: { status: string }) => x.status),
    ['PENDING', 'APPROVED', 'COMPLETED'],
  )
  assert.equal(rows[1].reply, '승인')
  assert.ok(!('actorId' in rows[1]))
  assert.equal((await get(history, owner))[1].actorId, staff.id)
  const notices = await get('notifications', member)
  assert.equal(notices.unread, 2)
  assert.equal((await get('notifications', other)).items[0].status, 'CLOSED')
  const read = 'notifications/' + notices.items[0].id + '/read'
  await patch(read, other, {}, 404)
  assert.equal((await patch(read, member)).changed, 1)
  assert.equal((await patch(read, member)).changed, 0)
  await patch('notifications/read-all', member)
  assert.equal((await get('notifications', member)).unread, 0)
  await get('admin/dashboard', member, 403)
  const stats = await get('admin/dashboard', staff)
  assert.equal(stats.members.total, 4)
  assert.equal(stats.animals.available, 0)
  assert.equal(stats.requests.total, 2)
  await request(path, 200, undefined, owner.token, 'DELETE')
  assert.equal((await get(history, member)).length, 3)
})

test(
  'chat authenticates each event, assigns a single agent, deduplicates retries and delivers read receipts',
  { timeout: 15000 },
  async (t) => {
    const { id } = await animal()
    const { id: requestId } = await request(
      'animals/' + id + '/requests',
      201,
      { type: 'INQUIRY', message: '안녕하세요' },
      member.token,
    )
    assert.equal((await get('chats', member)).items[0].lastMessage, '안녕하세요')
    assert.equal((await get('chats', other)).total, 0)
    await get('admin/chats', member, 403)
    const pending = (await get('admin/chats', staff)).items[0]
    assert.equal(pending.unread, 1)
    assert.equal(pending.handler, null)
    assert.equal(pending.canManage, true)
    const path = 'requests/' + requestId + '/messages'
    await get(path, other, 404)
    const connect = async (token: string) => {
      const socket = io(base, {
        auth: { token },
        transports: ['websocket'],
        forceNew: true,
        reconnection: false,
      })
      t.after(() => {
        socket.disconnect()
      })
      await once(socket, 'connect')
      return socket
    }
    const client = await connect(member.token)
    const home = await connect(member.token)
    assert.equal((await home.timeout(2000).emitWithAck('chat:watch-inbox', {})).data.watching, true)
    assert.equal((await get('chats/unread', member)).unread, 0)
    const agent = await connect(staff.token)
    const visitor = await connect(other.token)
    assert.equal((await client.timeout(2000).emitWithAck('chat:watch-staff', {})).code, 'FORBIDDEN')
    assert.equal(
      (await agent.timeout(2000).emitWithAck('chat:watch-staff', {})).data.watching,
      true,
    )
    const staffChange = once(agent, 'chat:rooms-changed')
    const room = { requestId }
    assert.equal((await visitor.timeout(2000).emitWithAck('chat:join', room)).code, 'NOT_FOUND')
    for (const socket of [client, agent])
      assert.equal(
        (await socket.timeout(2000).emitWithAck('chat:join', room)).data.requestId,
        requestId,
      )
    const firstMessage = once(client, 'chat:message')
    const badgeChanged = once(home, 'chat:unread-changed')
    const payload = { ...room, message: '무엇을 도와드릴까요?', clientId: randomUUID() }
    const ack = await agent.timeout(2000).emitWithAck('chat:send', payload)
    assert.ok(ack.data?.id, JSON.stringify(ack))
    assert.equal((await firstMessage)[0].id, ack.data.id)
    await badgeChanged
    await staffChange
    assert.equal((await agent.timeout(2000).emitWithAck('chat:send', payload)).data.id, ack.data.id)
    const observed = await get('admin/chats?room=' + requestId, owner)
    assert.equal(observed.total, 1)
    assert.equal(observed.items[0].handler.email, staff.email)
    assert.equal(observed.items[0].applicantId, member.id)
    assert.equal(observed.items[0].canManage, false)
    assert.equal((await get('admin/chats', staff)).items[0].canManage, true)
    assert.equal((await get(path, owner)).items[1].id, ack.data.id)
    const observer = await connect(owner.token)
    assert.equal(
      (await observer.timeout(2000).emitWithAck('chat:join', room)).data.requestId,
      requestId,
    )
    await request(path, 403, { message: '다른 관리자' }, owner.token)
    await patch(path + '/read', owner, { throughId: ack.data.id }, 403)
    assert.equal((await get('admin/chats', staff)).items[0].unread, 1)
    const memberRoom = (await get('chats', member)).items[0]
    assert.equal(memberRoom.unread, 1)
    assert.ok(!('handler' in memberRoom) && !('canManage' in memberRoom))
    assert.equal((await get('chats/unread', member)).unread, 1)
    assert.equal((await get('chats/unread', other)).unread, 0)
    const messages = await get(path, member)
    assert.equal(messages.items.length, 2)
    assert.equal((await get('notifications', member)).items[0].status, 'ANSWERED')
    const receipt = once(agent, 'chat:read')
    const badgeCleared = once(home, 'chat:unread-changed')
    await patch(path + '/read', member, { throughId: ack.data.id })
    await badgeCleared
    assert.equal((await get('chats/unread', member)).unread, 0)
    assert.equal((await receipt)[0].throughId, ack.data.id)
    assert.ok((await get(path, staff)).items[1].readAt)
    assert.equal((await get('admin/chats', staff)).items[0].readThrough, ack.data.id)
    assert.equal((await get('chats', member)).items[0].unread, 0)
    const nextMessage = once(agent, 'chat:message')
    const observedMessage = once(observer, 'chat:message')
    await request(path, 201, { message: '감사합니다' }, member.token)
    assert.equal((await observedMessage)[0].message, '감사합니다')
    assert.equal((await nextMessage)[0].message, '감사합니다')
    assert.equal((await get(path + '?after=' + messages.nextAfter, staff)).items.length, 1)
    await request('auth/logout', 200, {}, member.token)
    assert.equal(
      (await client.timeout(2000).emitWithAck('chat:join', room)).code,
      'UNAUTHENTICATED',
    )
    let leaked = false
    home.on('chat:unread-changed', () => {
      leaked = true
    })
    client.on('chat:message', () => {
      leaked = true
    })
    await request(path, 201, { message: '확인했습니다' }, staff.token)
    await delay(100)
    assert.equal(leaked, false)
  },
)

test('first sends reuse the same live room, retry safely and allow restarting cancelled chats', async () => {
  const { id } = await animal()
  const path = 'animals/' + id + '/chat'
  const first = { clientId: randomUUID(), message: '산책을 좋아하나요?' }
  const send = () => request(path, 201, first, other.token)
  const [a, b] = await Promise.all([send(), send()])
  assert.equal(a.id, b.id)
  const second = await request(
    path,
    201,
    { clientId: randomUUID(), message: '안녕하세요' },
    other.token,
  )
  assert.equal(a.requestId, second.requestId)
  const page = await get('chats', other)
  assert.equal(page.total, 1)
  assert.equal(page.items[0].lastMessage, '안녕하세요')
  await patch('requests/' + a.requestId + '/cancel', other)
  const next = await request(path, 201, { ...first, clientId: randomUUID() }, other.token)
  assert.notEqual(a.requestId, next.requestId)
  assert.equal((await get('chats?size=1', other)).totalPages, 2)
})
