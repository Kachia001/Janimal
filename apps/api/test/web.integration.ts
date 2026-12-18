import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { join } from 'node:path'
import { test } from 'node:test'
import { base, database, password, startApi } from './api-fixture'
import { bootstrapAdmin } from '../scripts/bootstrap-admin'

// Opt-in because the web workspace must be built before running this integration.
test('Nuxt SSR and proxy connect to an isolated NestJS adoption workflow', async (t) => {
  await startApi()
  const web = spawn(process.execPath, [join(__dirname, '../../web/.output/server/index.mjs')], {
    env: {
      ...process.env,
      NUXT_API_BASE_URL: base,
      NUXT_PUBLIC_SOCKET_URL: base,
      NITRO_HOST: '127.0.0.1',
      NITRO_PORT: '0',
      NODE_ENV: 'production',
    },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  t.after(() => {
    web.kill()
  })
  const [chunk] = await once(web.stdout, 'data', { signal: AbortSignal.timeout(15000) })
  const url = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
  assert.ok(url)
  async function api(path: string, token?: string, body?: object, method = body ? 'POST' : 'GET') {
    const headers = new Headers({ 'content-type': 'application/json' })
    if (token) headers.set('authorization', 'Bearer ' + token)
    const res = await fetch(url + '/api/' + path, { method, headers, body: JSON.stringify(body) })
    assert.ok(res.ok, path + ' returned ' + res.status)
    return (await res.json()).data
  }
  async function signup(email: string, admin = false) {
    const credentials = { email, password }
    const { id } = await api('auth/signup', undefined, credentials)
    if (admin) await bootstrapAdmin(database, id)
    return (await api('auth/login', undefined, credentials)).accessToken
  }
  const admin = await signup('center@example.org', true)
  const user = await signup('adopter@example.org')
  assert.equal((await api('auth/me', user)).role, 'USER')
  const retiring = await signup('retiring@example.org')
  assert.equal(
    (await api('auth/me', retiring, { currentPassword: password }, 'DELETE')).withdrawn,
    true,
  )
  assert.equal((await api('notifications', user)).unread, 0)
  const myPage = await fetch(url + '/mypage')
  assert.equal(myPage.status, 200)
  const gated = await myPage.text()
  assert.match(gated, /마이페이지/)
  assert.doesNotMatch(gated, /adopter@example.org/)
  assert.equal(
    (await api('auth/me', user, { displayName: '포근 회원' }, 'PATCH')).displayName,
    '포근 회원',
  )
  assert.equal((await api('auth/me', user)).displayName, '포근 회원')
  const pet = await api('animals', admin, { name: '테스트용 강아지', species: '개' })
  const response = await fetch(url)
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /<span class="text-primary"[^>]*>가족<\/span>이 되는 순간/)
  assert.match(html, /전체 보기/)
  for (const page of [response, myPage, await fetch(url + '/desktop')]) {
    assert.equal(page.headers.get('x-frame-options'), 'DENY')
    assert.equal(page.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(page.headers.get('referrer-policy'), 'strict-origin-when-cross-origin')
    assert.match(page.headers.get('permissions-policy') ?? '', /camera=\(\)/)
    const csp = page.headers.get('content-security-policy') ?? ''
    assert.match(csp, /frame-ancestors 'none'/)
    assert.ok(csp.includes("connect-src 'self' " + base.replace('http:', 'ws:')))
    assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/)
    const pageHtml = page === response ? html : page === myPage ? gated : await page.text()
    for (const [, source] of pageHtml.matchAll(/<script(?: type="importmap")?>(.*?)<\/script>/gs)) {
      assert.ok(
        csp.includes("'sha256-" + createHash('sha256').update(source).digest('base64') + "'"),
      )
    }
  }
  const cats = await (await fetch(url + '/animals?category=고양이')).text()
  assert.match(cats, /조건에 맞는 동물이 없어요/)
  const dogs = await (await fetch(url + '/animals?category=강아지')).text()
  assert.match(dogs, /<article\b[^]*?테스트용 강아지[^]*?<\/article>/)
  assert.match(html, /테스트용 강아지/)
  assert.ok(html.includes('socketUrl:' + JSON.stringify(base)))
  assert.doesNotMatch(html, /현재 입양 가능한 동물이 없어/)
  assert.doesNotMatch(html, /href="\/?#(?:guide|faq|animals)"|<section[^>]*id="(?:guide|faq)"/)
  for (const [path, heading] of [
    ['/about', '센터 소개'],
    ['/guide', '입양 가이드'],
    ['/faq', '자주 묻는 질문'],
  ] as const) {
    assert.ok(html.includes('href="' + path + '"'))
    const page: Response = await fetch(url + path)
    assert.equal(page.status, 200)
    const content = await page.text()
    assert.ok(content.includes('<title>' + heading))
    assert.match(content, new RegExp('<h1[^>]*>\\s*' + heading))
  }
  const photo = await fetch(url + pet.imageUrl)
  assert.equal(photo.headers.get('content-type'), 'image/webp')
  assert.equal(Buffer.from(await photo.arrayBuffer()).toString('ascii', 0, 4), 'RIFF')
  const path = 'animals/' + pet.id + '/requests'
  await api('favorites/' + pet.id, user, {}, 'POST')
  assert.deepEqual(await api('favorites', user), [pet.id])
  assert.deepEqual(await api('favorites', admin), [])
  assert.equal((await api('favorites/animals', user)).items[0].id, pet.id)
  assert.equal((await api('favorites/animals', admin)).total, 0)
  await api('favorites/' + pet.id, user, undefined, 'DELETE')
  assert.deepEqual(await api('favorites', user), [])
  const sharp = (await import('sharp')).default
  const photos = await Promise.all(
    ['red', 'blue'].map(
      async (background) =>
        'data:image/webp;base64,' +
        (
          await sharp({ create: { width: 10, height: 10, channels: 3, background } })
            .webp()
            .toBuffer()
        ).toString('base64'),
    ),
  )
  assert.equal((await api('animals/' + pet.id, admin, { photos }, 'PATCH')).photoCount, 2)
  for (const i of [0, 1]) {
    const response: Response = await fetch(url + pet.imageUrl + '?photo=' + i)
    assert.equal(response.status, 200)
    const pixel = await sharp(Buffer.from(await response.arrayBuffer()))
      .raw()
      .toBuffer()
    assert.ok(pixel[2 * i] > 200)
  }
  assert.equal((await api('animals/' + pet.id, admin, { photos: [] }, 'PATCH')).photoCount, 0)
  const greeting = await api('chats/greeting', user)
  assert.equal(greeting.message, '안녕하세요. 포근 동물보호센터입니다.\n무엇을 도와드릴까요?')
  const first = await api('animals/' + pet.id + '/chat', user, {
    greetingId: greeting.id,
    clientId: crypto.randomUUID(),
    message: '산책을 좋아하나요?',
  })
  const chat = 'requests/' + first.requestId + '/messages'
  const template = { message: '안녕하세요!\n문의 내용을 남겨 주세요.' }
  await api('admin/chats/greeting', admin, template, 'PATCH')
  assert.equal((await api('chats/greeting', user)).message, template.message)
  assert.equal((await api('admin/chats', admin)).items[0].unread, 1)
  await api(chat, admin, { message: '네, 좋아해요.' })
  assert.equal((await api('chats', user)).items[0].lastMessage, '네, 좋아해요.')
  const history = await api(chat + '?after=0&size=100', user)
  assert.deepEqual(history.greeting, greeting)
  assert.equal(history.items.at(-1).message, '네, 좋아해요.')
  await api(chat + '/read', user, { throughId: history.nextAfter }, 'PATCH')
  assert.equal((await api('chats', user)).items[0].unread, 0)
  const adoption = await api(path, user, { type: 'ADOPTION', message: '입양을 신청합니다.' })
  for (const [section, title] of [
    ['', '운영 현황'],
    ['/chat', '상담 채팅'],
    ['/applications', '입양 신청'],
    ['/users', '이용자 관리'],
    ['/animals', '동물 관리'],
    ['/greeting', '채팅 인사말 설정'],
  ]) {
    const page: Response = await fetch(url + '/admin' + section)
    assert.equal(page.status, 200)
    const html = await page.text()
    assert.ok(html.includes('<title>' + title + ' | 포근 관리자'))
    assert.match(html, /관리자 페이지/)
    assert.doesNotMatch(html, /adopter@example.org|산책을 좋아하나요/)
  }
  const dashboard = await api('admin/dashboard', admin)
  assert.equal(dashboard.members.total, 2)
  assert.equal(dashboard.requests.total, 2)
  const found = await api('admin/users?search=' + encodeURIComponent('포근'), admin)
  assert.equal(found.total, 1)
  assert.equal(found.items[0].email, 'adopter@example.org')
  assert.equal((await api('admin/requests?size=10&page=1', admin)).total, 2)
  await api('admin/requests/' + adoption.id, admin, { status: 'APPROVED' }, 'PATCH')
  assert.equal((await api('requests/' + adoption.id, user)).status, 'APPROVED')
  assert.equal((await api('animals?available=true', user)).total, 0)
  assert.equal((await api('notifications', user)).unread, 2)
  await api('notifications/read-all', user, {}, 'PATCH')
  assert.equal((await api('notifications', user)).unread, 0)
  const newPassword = password + ' 변경'
  await api('auth/password', user, { currentPassword: password, newPassword }, 'PATCH')
  const expired = await fetch(url + '/api/auth/me', {
    headers: { authorization: 'Bearer ' + user },
  })
  assert.equal(expired.status, 401)
  const session = await api('auth/login', undefined, {
    email: 'adopter@example.org',
    password: newPassword,
  })
  assert.equal(session.user.displayName, '포근 회원')
  await api('auth/logout', session.accessToken, {})
  const id = found.items[0].id
  const suspension = 'admin/users/' + id + '/suspension'
  assert.ok((await api(suspension, admin, { suspended: true }, 'PATCH')).suspendedAt)
  assert.equal((await api(suspension, admin, { suspended: false }, 'PATCH')).suspendedAt, null)
  for (const role of ['ADMIN', 'USER'])
    assert.equal((await api('auth/users/' + id + '/role', admin, { role }, 'PATCH')).role, role)
})
