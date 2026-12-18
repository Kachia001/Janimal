import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seedAnimals } from '../scripts/seed-animals'
import { base, database, password, request, startApi } from './api-fixture'

test('demo animals are seeded once and support inquiries and adoption', async () => {
  await startApi()
  assert.equal(await seedAnimals(database), 8)
  assert.equal(await seedAnimals(database), 0)
  const page = await request('animals?available=true', 200, undefined, undefined, 'GET')
  assert.equal(page.total, 8)
  for (const animal of page.items) {
    assert.match(animal.description, /입양 신청 테스트용 동물로, 예시 사진을 사용했습니다\./)
    const image = await fetch(base + animal.imageUrl)
    assert.equal(image.status, 200)
    assert.equal(image.headers.get('content-type'), 'image/webp')
    await image.arrayBuffer()
  }
  const credentials = { email: 'visitor@example.org', password }
  await request('auth/signup', 201, credentials)
  const { accessToken } = await request('auth/login', 200, credentials)
  const path = 'animals/' + page.items[0].id + '/requests'
  for (const type of ['INQUIRY', 'ADOPTION']) {
    const saved = await request(path, 201, { type, message: '보리를 만나고 싶어요.' }, accessToken)
    assert.equal(saved.status, 'PENDING')
  }
})
