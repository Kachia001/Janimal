import assert from 'node:assert/strict'
import { io } from 'socket.io-client'

const webUrl = new URL(process.env.WEB_URL ?? 'http://127.0.0.1:3000')
const apiUrl = new URL(process.env.API_URL ?? 'http://127.0.0.1:4000')

for (const [service, baseUrl] of [
  ['NestJS', apiUrl],
  ['Nuxt → NestJS', webUrl],
]) {
  const response = await fetch(new URL('/api/health', baseUrl), {
    signal: AbortSignal.timeout(8000),
  })
  assert.equal(response.status, 200, `${service} HTTP status`)
  assert.deepEqual(await response.json(), { status: 'ok' }, `${service} health response`)
  console.log(`${service} HTTP OK`)
}

const socket = io(apiUrl.origin, {
  path: '/socket.io',
  transports: ['websocket'],
  extraHeaders: { Origin: webUrl.origin },
  reconnection: false,
  timeout: 8000,
})

try {
  await new Promise((resolve, reject) => {
    socket.once('connect', resolve)
    socket.once('connect_error', reject)
  })
  const response = await socket.timeout(8000).emitWithAck('health:ping')
  assert.deepEqual(response, { status: 'ok' }, 'Socket.IO health response')
  console.log('NestJS Socket.IO (websocket) OK')
} finally {
  socket.disconnect()
}
