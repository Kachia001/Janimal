const { test } = require('node:test')
const assert = require('node:assert/strict')
const { Inbox } = require('../inbox.cjs')
const { apiOrigin, isId } = require('../api.cjs')

function room(lastId, overrides = {}) {
  return {
    id: String(lastId),
    lastId,
    unread: 1,
    lastFromApplicant: true,
    status: 'PENDING',
    ...overrides,
  }
}
const page = (...items) => ({ items, page: 1, totalPages: 1 })

test('allow only configured API origins and UUID v4 detail IDs', () => {
  assert.equal(apiOrigin(), 'http://127.0.0.1:4000')
  assert.equal(apiOrigin('https://api.example.org/'), 'https://api.example.org')
  for (const url of [
    'file:///tmp',
    'http://external.example',
    'https://x:y@example.org',
    'https://a/api',
  ])
    assert.throws(() => apiOrigin(url))
  assert.ok(isId('80ab475d-4bfc-420b-a1ee-ed3790d93079'))
  assert.ok(!isId('../auth/me'))
})

test('skip initial unread, staff replies, closed, read and duplicate events', async () => {
  const popups = []
  let list = page(room(1))
  const inbox = new Inbox(
    { rooms: async () => list },
    () => {},
    (r) => popups.push(r.lastId),
  )
  await inbox.refresh()
  list = page(
    room(7, { canManage: false }),
    room(6, { lastFromApplicant: false }),
    room(5, { status: 'CLOSED' }),
    room(4, { unread: 0 }),
    room(3, { status: 'ANSWERED' }),
    room(2),
    room(1),
  )
  await inbox.refresh()
  await inbox.refresh()
  assert.deepEqual(popups, [2, 3])
})

test('recover missed pages after a failed refresh and stop in-flight notifications on logout', async () => {
  const popups = []
  let pages = [page()]
  const inbox = new Inbox(
    { rooms: async (n = 1) => pages[n - 1] },
    () => {},
    (r) => popups.push(r.lastId),
  )
  await inbox.refresh()
  pages = [{ ...page(room(2)), totalPages: 2 }, undefined]
  await inbox.refresh()
  pages[1] = { ...page(room(1)), page: 2, totalPages: 2 }
  await inbox.refresh()
  assert.deepEqual(popups, [1, 2])
  pages = [page(room(3))]
  const pending = inbox.refresh()
  inbox.stop()
  await pending
  assert.deepEqual(popups, [1, 2])
})
