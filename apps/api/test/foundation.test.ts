import 'reflect-metadata'
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { Controller, Get, Module, Query, type INestApplication } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { MessageBody, SubscribeMessage } from '@nestjs/websockets'
import { io, type Socket } from 'socket.io-client'
import { AppModule } from '../src/app.module'
import { Public, Roles, type Principal } from '../src/common/access.guard'
import { readSecret } from '../src/common/environment'
import { DomainError } from '../src/common/errors/app-error'
import { RequestSignal } from '../src/common/operation.interceptor'
import { PageQuery, pageResult } from '../src/common/pagination'
import { ApiGateway } from '../src/common/socket'
import { configureApi } from '../src/configure-api'
import { DatabaseService } from '../src/database/database.service'

test('dashboard secrets accept raw values and quoted .env entries without altering URL data', () => {
  for (const name of ['DATABASE_URL', 'PASSWORD_PEPPER'] as const) {
    const original = process.env[name]
    const value =
      name === 'DATABASE_URL' ? 'postgresql://a:b%40c@db/test?sslmode=require' : 'ab'.repeat(32)
    try {
      for (const input of [
        value,
        '"' + value + '"',
        "'" + value + "'",
        name + '="' + value + '"',
      ]) {
        process.env[name] = input + '\n'
        assert.equal(readSecret(name), value)
      }
      delete process.env[name]
      assert.equal(readSecret(name), undefined)
    } finally {
      if (original === undefined) delete process.env[name]
      else process.env[name] = original
    }
  }
})

let started: (signal: AbortSignal) => void
async function wait(signal: AbortSignal) {
  started(signal)
  await delay(5000, undefined, { signal })
}

@Controller('fixture')
class FixtureController {
  @Get()
  @Public()
  list(@Query() query: PageQuery) {
    return pageResult([query.offset], 42, query)
  }

  @Get('slow')
  @Public()
  slow(@RequestSignal() signal: AbortSignal) {
    return wait(signal)
  }

  @Get('conflict')
  @Public()
  conflict() {
    throw new DomainError('CONFLICT')
  }

  @Get('unexpected')
  @Public()
  unexpected() {
    throw new Error('private driver details')
  }

  @Get('admin')
  @Roles('ADMIN')
  admin() {
    return true
  }
}

@ApiGateway()
class FixtureGateway {
  @SubscribeMessage('fixture:page')
  @Public()
  page(@MessageBody() query: PageQuery) {
    return query.offset
  }

  @SubscribeMessage('fixture:slow')
  @Public()
  slow(@RequestSignal() signal: AbortSignal) {
    return wait(signal)
  }

  @SubscribeMessage('fixture:private')
  privateMessage() {
    return 'private'
  }
}

@Module({ imports: [AppModule], controllers: [FixtureController], providers: [FixtureGateway] })
class TestModule {}

let app: INestApplication
let base: string
let socket: Socket
let principal: Principal | undefined

before(async () => {
  delete process.env.DATABASE_URL
  process.env.NODE_ENV = 'test'
  process.env.SWAGGER_ENABLED = 'true'
  process.env.OPERATION_TIMEOUT_MS = '500'
  app = await NestFactory.create(TestModule, { logger: false, abortOnError: false })
  app.use((req: { user?: Principal }, _res: unknown, next: () => void) => {
    req.user = principal
    next()
  })
  configureApi(app)
  await app.listen(0, '127.0.0.1')
  base = await app.getUrl()
  socket = io(base, { transports: ['websocket'], reconnection: false, timeout: 3000 })
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve)
    socket.once('connect_error', reject)
  })
})

after(async () => {
  socket?.disconnect()
  await app?.close()
})

async function get(path: string, status: number) {
  const response = await fetch(base + '/api/' + path)
  const body = await response.json()
  assert.equal(response.status, status, JSON.stringify(body))
  assert.ok(response.headers.get('x-request-id'))
  if (path !== 'health') assert.equal(body.requestId, response.headers.get('x-request-id'))
  return body
}

test('liveness stays compatible and readiness fails safely without a DB', async () => {
  assert.deepEqual(await get('health', 200), { status: 'ok' })
  assert.deepEqual(await socket.timeout(2000).emitWithAck('health:ping'), { status: 'ok' })
  const error = await get('health/ready', 503)
  assert.equal(error.code, 'DEPENDENCY_UNAVAILABLE')
  assert.doesNotMatch(JSON.stringify(error), /DATABASE_URL|stack|cause/)
})

test('Swagger includes both health routes', async () => {
  const spec = await (await fetch(base + '/api/docs-json')).json()
  assert.ok(spec.paths['/api/health'].get)
  assert.ok(spec.paths['/api/health/ready'].get)
})

test('pagination transforms, defaults, limits and redacts invalid input', async () => {
  assert.deepEqual((await get('fixture', 200)).data, {
    items: [0],
    page: 1,
    size: 20,
    total: 42,
    totalPages: 3,
  })
  assert.deepEqual((await get('fixture?page=3&size=10', 200)).data.items, [20])
  for (const query of ['page=0', 'size=101', 'size=1.1', 'other=secret']) {
    const body = await get('fixture?' + query, 400)
    assert.equal(body.code, 'VALIDATION_FAILED')
    assert.ok(body.details.length)
    assert.doesNotMatch(JSON.stringify(body), /secret/)
  }
})

test('access is denied by default and roles use the server principal', async () => {
  try {
    assert.equal((await get('fixture/admin', 401)).code, 'UNAUTHENTICATED')
    principal = { id: '1', role: 'USER' }
    assert.equal((await get('fixture/admin', 403)).code, 'FORBIDDEN')
    principal = { id: '2', role: 'ADMIN' }
    assert.equal((await get('fixture/admin', 200)).data, true)
  } finally {
    principal = undefined
  }
})

test('domain, unknown route and unexpected errors use public codes', async () => {
  assert.equal((await get('fixture/conflict', 409)).code, 'CONFLICT')
  assert.equal((await get('missing', 404)).code, 'NOT_FOUND')
  const error = await get('fixture/unexpected', 500)
  assert.equal(error.code, 'INTERNAL_ERROR')
  assert.doesNotMatch(JSON.stringify(error), /private driver details/)
})

test('WebSocket validates DTOs and checks access before dispatch', async () => {
  const page = await socket.timeout(2000).emitWithAck('fixture:page', { page: 2 })
  assert.equal(page.data, 20)
  assert.ok(page.requestId)
  const invalid = await socket.timeout(2000).emitWithAck('fixture:page', { size: 0 })
  assert.equal(invalid.code, 'VALIDATION_FAILED')
  assert.ok(invalid.requestId)
  const denied = await socket.timeout(2000).emitWithAck('fixture:private', { role: 'ADMIN' })
  assert.equal(denied.code, 'UNAUTHENTICATED')
})

test(
  'WebSocket errors without ACK go only to the requesting socket',
  { timeout: 2000 },
  async () => {
    const failure = new Promise<{ code: string }>((resolve) => socket.once('exception', resolve))
    socket.emit('fixture:private')
    assert.equal((await failure).code, 'UNAUTHENTICATED')
  },
)

test('HTTP and socket timeouts cancel work and return a structured error', async () => {
  const signals: AbortSignal[] = []
  started = (signal) => signals.push(signal)
  const [http, ws] = await Promise.all([
    get('fixture/slow', 503),
    socket.timeout(2000).emitWithAck('fixture:slow'),
  ])
  assert.equal(http.code, 'OPERATION_TIMEOUT')
  assert.equal(ws.code, http.code)
  assert.equal(signals.length, 2)
  assert.notEqual(signals[0], signals[1])
  for (const signal of signals) assert.equal(signal.reason.code, 'OPERATION_TIMEOUT')
})

test('HTTP disconnect cancels work', { timeout: 2500 }, async () => {
  const ready = new Promise<AbortSignal>((resolve) => {
    started = resolve
  })
  const controller = new AbortController()
  const request = fetch(base + '/api/fixture/slow', { signal: controller.signal })
  const signal = await ready
  const cancelled = once(signal, 'abort')
  controller.abort()
  await assert.rejects(request, { name: 'AbortError' })
  await cancelled
  assert.equal(signal.reason.code, 'CLIENT_DISCONNECTED')
})

test('socket disconnect cancels independent concurrent operations', { timeout: 2500 }, async () => {
  const signals: AbortSignal[] = []
  const ready = new Promise<void>((resolve) => {
    started = (signal) => {
      signals.push(signal)
      if (signals.length === 2) resolve()
    }
  })
  socket.emit('fixture:slow')
  socket.emit('fixture:slow')
  await ready
  assert.notEqual(signals[0], signals[1])
  const cancelled = signals.map((signal) => once(signal, 'abort'))
  socket.disconnect()
  await Promise.all(cancelled)
  for (const signal of signals) assert.equal(signal.reason.code, 'CLIENT_DISCONNECTED')
})

test('already cancelled transactions do not initialize a connection', async () => {
  const database = new DatabaseService()
  await assert.rejects(
    database.transaction(AbortSignal.abort(), async () => assert.fail()),
    { name: 'AbortError' },
  )
})
