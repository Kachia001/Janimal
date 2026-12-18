import 'reflect-metadata'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { before, test } from 'node:test'
import { bootstrapAdmin } from '../scripts/bootstrap-admin'
import { base, database, password, request, startApi } from './api-fixture'

const inquiry = { type: 'INQUIRY', message: ' 다른 동물과 잘 지내나요? ' }
const adoption = { type: 'ADOPTION', message: '가족과 함께 입양하고 싶습니다.' }
const answer = { status: 'ANSWERED', reply: '다른 강아지들과 잘 지냅니다.' }
const approve = { status: 'APPROVED' }
let root: string, admin: string, member: string, other: string, animalId: string

async function account(email: string) {
  const credentials = { email, password }
  const { id } = await request('auth/signup', 201, credentials)
  const { accessToken } = await request('auth/login', 200, credentials)
  return { id, accessToken }
}

before(async () => {
  await startApi()
  const owner = await account('owner@example.org')
  await bootstrapAdmin(database, owner.id)
  root = owner.accessToken
  const staff = await account('staff@example.org')
  admin = staff.accessToken
  await request('auth/users/' + staff.id + '/role', 200, { role: 'ADMIN' }, root, 'PATCH')
  member = (await account('member@example.org')).accessToken
  other = (await account('other@example.org')).accessToken
  animalId = (await request('animals', 201, { name: '보리', species: '개' }, admin)).id
})

function get(path: string, status = 200, token?: string) {
  return request(path, status, undefined, token, 'GET')
}

test('public animal selection and request validation', async () => {
  const page = await get('animals?size=1')
  assert.equal(page.total, 1)
  const animal = await get('animals/' + animalId)
  assert.deepEqual(page.items, [animal])
  assert.equal(animal.adoptionAvailable, true)
  assert.equal(animal.imageUrl, '/api/animals/' + animalId + '/image')
  assert.ok(!('createdBy' in animal || 'imageName' in animal))
  await get('animals?page=0', 400)
  await get('animals/' + randomUUID(), 404)
  const path = 'animals/' + animalId + '/requests'
  await request(path, 401, inquiry)
  await request('animals/missing/requests', 400, inquiry, member)
  await request('animals/' + randomUUID() + '/requests', 404, inquiry, member)
  for (const payload of [
    { ...inquiry, applicantId: randomUUID() },
    { ...inquiry, status: 'APPROVED' },
    { ...inquiry, type: 'OTHER' },
    { ...inquiry, message: '  ' },
    { ...adoption, message: 'a'.repeat(2001) },
  ]) {
    await request(path, 400, payload, member)
  }
  await get('requests', 401)
  await get('admin/requests', 403, member)
  await get('requests?applicantId=' + randomUUID(), 400, member)
})

test('only the author and administrators see the inquiry, and only admins can answer', async () => {
  const path = 'animals/' + animalId + '/requests'
  const saved = await request(path, 201, inquiry, member)
  assert.equal(saved.status, 'PENDING')
  assert.equal(saved.message, inquiry.message.trim())
  await request(path, 409, inquiry, member)
  const detail = 'requests/' + saved.id
  await get(detail, 404, other)
  await request(detail + '/cancel', 404, {}, other, 'PATCH')
  assert.equal((await get('requests', 200, other)).total, 0)
  assert.equal((await get('requests', 200, member)).items[0].id, saved.id)
  const inbox = await get(
    'admin/requests?status=PENDING&type=INQUIRY&animalId=' + animalId,
    200,
    admin,
  )
  assert.equal(inbox.total, 1)
  assert.equal(inbox.items[0].animalName, '보리')
  assert.equal(inbox.items[0].applicantEmail, 'member@example.org')
  assert.equal((await get(detail, 200, root)).id, saved.id)
  const review = 'admin/' + detail
  await request(review, 403, answer, member, 'PATCH')
  await request(review, 409, approve, admin, 'PATCH')
  await request(review, 400, { status: 'ANSWERED' }, admin, 'PATCH')
  await request(review, 400, { status: 'ANSWERED', reply: '   ' }, admin, 'PATCH')
  await request(review, 200, answer, admin, 'PATCH')
  await request(review, 409, answer, root, 'PATCH')
  const result = await get(detail, 200, member)
  assert.equal(result.reply, answer.reply)
  assert.equal(result.status, 'ANSWERED')
  assert.ok(result.resolvedAt)
  await request(detail + '/cancel', 409, {}, member, 'PATCH')
})

test('withdrawal and rejection allow reapplication but an admin cannot review their own application', async () => {
  const path = 'animals/' + animalId + '/requests'
  const own = await request(path, 201, adoption, admin)
  await request('admin/requests/' + own.id, 403, approve, admin, 'PATCH')
  await request('admin/requests/' + own.id, 409, answer, root, 'PATCH')
  await request(
    'admin/requests/' + own.id,
    200,
    { status: 'REJECTED', reply: '보류' },
    root,
    'PATCH',
  )
  const next = await request(path, 201, adoption, admin)
  const cancelled = await request('requests/' + next.id + '/cancel', 200, {}, admin, 'PATCH')
  assert.equal(cancelled.status, 'CANCELLED')
  await request('admin/requests/' + next.id, 409, approve, root, 'PATCH')
  assert.equal((await get('animals/' + animalId)).adoptionAvailable, true)
})

test('competing approvals close other applications and leave inquiries open', async () => {
  const id = (await request('animals', 201, { name: '두부', species: '고양이' }, admin)).id
  const path = 'animals/' + id + '/requests'
  const first = await request(path, 201, adoption, member)
  const pending = 'requests?type=ADOPTION&status=PENDING&size=1&animalId=' + id
  assert.equal((await get(pending, 200, member)).total, 1)
  assert.equal((await get(pending, 200, other)).total, 0)
  const duplicate = await fetch(base + '/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + member },
    body: JSON.stringify(adoption),
  })
  assert.equal(duplicate.status, 409)
  const response = await duplicate.json()
  assert.equal(response.code, 'DUPLICATE_ADOPTION')
  assert.equal(response.message, '이미 입양 신청을 접수한 동물입니다.')
  const second = await request(path, 201, adoption, other)
  const question = await request(path, 201, inquiry, other)
  const results = await Promise.all(
    [first, second].map((item, i) =>
      fetch(base + '/api/admin/requests/' + item.id, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + (i ? root : admin),
        },
        body: JSON.stringify(approve),
      }),
    ),
  )
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
  const list = await get('admin/requests?type=ADOPTION&animalId=' + id, 200, admin)
  assert.equal(list.total, 2)
  assert.deepEqual(list.items.map((item: { status: string }) => item.status).sort(), [
    'APPROVED',
    'CLOSED',
  ])
  assert.equal((await get('requests/' + question.id, 200, other)).status, 'PENDING')
  assert.equal((await get('animals/' + id)).adoptionAvailable, false)
  assert.equal((await get('animals/' + animalId)).adoptionAvailable, true)
  await request(path, 409, adoption, admin)
})

test('visits, staff notes, revocation, reapplication and handover preserve the audit trail', async () => {
  const animal = await request('animals', 201, { name: '모모', species: '개' }, admin)
  const path = 'animals/' + animal.id + '/requests'
  const first = await request(path, 201, adoption, member)
  const review = 'admin/requests/' + first.id
  const edit = (route: string, data: object, status = 200, token = admin) =>
    request(route, status, data, token, 'PATCH')
  await edit(review + '/memo', { memo: 'internal' }, 403, member)
  await edit(review + '/memo', { memo: 'internal' })
  await edit(review + '/schedule', { stage: 'REVIEW', reply: 'review' })
  await edit(review + '/schedule', { stage: 'VISIT' }, 400)
  await edit(review + '/schedule', { stage: 'VISIT', visitAt: new Date(0).toISOString() }, 400)
  for (const days of [1, 2])
    await edit(review + '/schedule', {
      stage: 'VISIT',
      visitAt: new Date(Date.now() + days * 86400000).toISOString(),
    })
  const search = await get(
    'admin/requests?type=ADOPTION&q=' + encodeURIComponent('모모'),
    200,
    admin,
  )
  assert.equal(search.items[0].memo, 'internal')
  assert.equal((await get('requests/' + first.id, 200, admin)).memo, 'internal')
  assert.equal(search.items[0].stage, 'VISIT')
  assert.ok(!JSON.stringify(await get('requests', 200, member)).includes('internal'))
  assert.ok(!JSON.stringify(await get('requests/' + first.id, 200, member)).includes('internal'))
  await edit(review, approve)
  await edit(review + '/schedule', { stage: 'REVIEW' }, 409)
  await edit(review, { status: 'CANCELLED' }, 400)
  await edit(review, { status: 'CANCELLED', reply: 'withdrawal' })
  assert.equal((await get('animals/' + animal.id)).adoptionAvailable, true)
  const next = await request(path, 201, adoption, member)
  await edit('admin/requests/' + next.id, approve)
  await edit('requests/' + next.id + '/cancel', {}, 400, member)
  await edit('requests/' + next.id + '/cancel', { reply: 'reason' }, 200, member)
  const last = await request(path, 201, adoption, other)
  await edit('admin/requests/' + last.id, { ...approve, reply: 'keep this' })
  await edit('admin/requests/' + last.id, { status: 'COMPLETED' })
  assert.equal((await get('requests/' + last.id, 200, other)).reply, 'keep this')
  await edit('requests/' + last.id + '/cancel', { reply: 'too late' }, 409, other)
  assert.equal((await get('requests/' + first.id + '/history', 200, member)).length, 6)
})
test('chat pages, closing and reopening, filter only the selected conversation', async () => {
  const animal = await request('animals', 201, { name: '초롱', species: '개' }, admin)
  const start = () =>
    request(
      'animals/' + animal.id + '/chat',
      201,
      { clientId: randomUUID(), message: 'start' },
      member,
    )
  const first = await start()
  const path = 'requests/' + first.requestId + '/messages'
  const close = 'admin/chats/' + first.requestId + '/close'
  await request(close, 409, {}, admin, 'PATCH')
  const middle = await request(path, 201, { message: 'middle' }, admin)
  const room = async () => (await get('admin/chats?room=' + first.requestId, 200, admin)).items[0]
  assert.equal((await room()).lastFromApplicant, false)
  const last = await request(path, 201, { message: 'last' }, member)
  assert.equal((await room()).lastFromApplicant, true)
  const latest = await get(path + '?size=2&before=0', 200, member)
  assert.equal(latest.hasMore, true)
  assert.deepEqual(
    latest.items.map((m: { id: number }) => m.id),
    [middle.id, last.id],
  )
  assert.equal((await get(path + '?before=' + middle.id, 200, member)).items.length, 1)
  assert.equal((await get('admin/chats?q=last', 200, admin)).total, 1)
  assert.equal((await get('chats?room=' + first.requestId, 200, other)).total, 0)
  await request(close, 403, {}, member, 'PATCH')
  await request(close, 403, {}, root, 'PATCH')
  await request(close, 200, {}, admin, 'PATCH')
  await request(path, 409, { message: 'closed' }, member)
  assert.equal((await get('chats?animal=' + animal.id, 200, member)).total, 0)
  assert.notEqual((await start()).requestId, first.requestId)
})
