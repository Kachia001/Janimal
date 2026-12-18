const { app, dialog, ipcMain, protocol, safeStorage } = require('electron')
const { Api, apiOrigin, isId } = require('./api.cjs')
const { Inbox } = require('./inbox.cjs')
const { SessionStore, CredentialStore } = require('./session-store.cjs')
const { Windows } = require('./windows.cjs')

let windows, api, inbox, origin, saved, credentials, expiryTimer
let loggingIn = false
let remember = false

function endSession(reason, closing = false) {
  clearTimeout(expiryTimer)
  inbox?.stop()
  inbox = undefined
  if (!closing || !remember) api?.logout()
  api = undefined
  remember = false
  windows.clear()
  if (!closing) {
    try {
      saved.clear()
    } catch {
      reason = '저장된 세션을 삭제할 수 없습니다. 앱 데이터 폴더의 권한을 확인해 주세요.'
    }
  }
  if (reason) windows.main.send('expired', reason)
}

function check(valid) {
  if (!valid) throw new Error('허용되지 않은 요청입니다.')
}
const validPage = (n) => Number.isSafeInteger(n) && n > 0
const text = (v, max = 2000) => typeof v === 'string' && v.length <= max

async function authenticate(input) {
  check(!api && !loggingIn)
  loggingIn = true
  try {
    let invalid = false
    const expired = '로그인이 만료되었거나 권한이 변경되었습니다.'
    const client = new Api(origin, () => {
      invalid = true
      if (api === client) endSession(expired)
    })
    if (input) {
      const { email, persist, rememberEmail, rememberPassword } = input
      const password = input.password ?? (await credentials.passwordFor(email))
      await client.login(email, password)
      try {
        if (persist) await saved.save(client.token, client.expiresAt)
        else saved.clear()
        if (rememberEmail) await credentials.save(email, rememberPassword ? password : undefined)
        else credentials.clear()
      } catch {
        client.logout()
        saved.clear()
        throw new Error(
          '로그인 정보를 저장할 수 없습니다. 기억 및 로그인 유지 옵션을 해제하고 다시 시도해 주세요.',
        )
      }
      remember = persist
    } else {
      const session = await saved.load()
      if (!session) return null
      try {
        await client.restore(session)
      } catch (error) {
        if (!invalid) throw error
        saved.clear()
        return null
      }
      remember = true
    }
    api = client
    expiryTimer = setTimeout(() => endSession(expired), Date.parse(client.expiresAt) - Date.now())
    inbox = new Inbox(
      client,
      (state) => {
        windows.main.send('inbox', state)
        if (state.first) {
          for (const child of windows.details.values()) {
            if (child.kind === 'chat') child.send('refresh')
          }
        }
      },
      (room) => windows.notify(room),
    )
    void inbox.start()
    return client.user
  } finally {
    loggingIn = false
  }
}

async function dispatch(sender, action, a, b, c) {
  const { kind, id } = sender
  if (action === 'init')
    return {
      kind,
      id,
      server: kind === 'main' ? origin : undefined,
      preview: sender.preview,
      user: kind === 'popup' ? undefined : api?.user,
      hasSession: kind === 'main' && !api && saved.exists,
      live: inbox?.live,
    }
  if (kind === 'main' && action === 'restore') return authenticate()
  if (kind === 'main' && action === 'loginHint' && !api && !loggingIn) return credentials.hint()
  if (kind === 'main' && action === 'forgetLogin' && !api && !loggingIn) {
    check(typeof a === 'boolean')
    loggingIn = true
    try {
      await credentials.forget(a)
    } finally {
      loggingIn = false
    }
    return
  }
  if (kind === 'main' && action === 'login') {
    const { persist, rememberEmail, rememberPassword } = c ?? {}
    check(
      text(a, 254) &&
        (text(b, 512) || (b === null && rememberPassword)) &&
        [persist, rememberEmail, rememberPassword].every((flag) => typeof flag === 'boolean') &&
        (!rememberPassword || rememberEmail),
    )
    return authenticate({ email: a, password: b, persist, rememberEmail, rememberPassword })
  }
  if (kind === 'main' && action === 'logout' && !loggingIn) return endSession()
  check(api)
  if (kind === 'main') {
    switch (action) {
      case 'open':
        check(['chat', 'application'].includes(a) && isId(b))
        return windows.detail(a, b, api)
      case 'rooms':
        check(validPage(a) && text(b, 100))
        return api.rooms(a, b)
      case 'applications':
        check(validPage(a) && text(b, 20) && text(c, 254))
        return api.call(
          'admin/requests?' +
            new URLSearchParams({
              type: 'ADOPTION',
              size: '10',
              page: a,
              ...(b && { status: b }),
              ...(c && { q: c }),
            }),
        )
    }
  }
  if (kind === 'popup') {
    if (action === 'dismiss') return sender.close()
    if (action === 'view') return windows.detail('chat', id, api)
  }
  if (kind === 'chat') {
    const path = 'requests/' + id + '/messages'
    switch (action) {
      case 'room':
        return (await api.rooms(1, '', id)).items[0]
      case 'messages':
        check(
          Number.isSafeInteger(a) &&
            a >= 0 &&
            (b === undefined || (Number.isSafeInteger(b) && b >= 0)),
        )
        return api.call(path + '?size=40&' + (b === undefined ? 'after=' + a : 'before=' + b))
      case 'send':
        check(text(a) && isId(b))
        return api.call(path, { message: a, clientId: b })
      case 'read': {
        check(validPage(a))
        const result = await api.call(path + '/read', { throughId: a }, 'PATCH')
        void inbox?.refresh()
        return result
      }
      case 'closeChat':
        return api.call('admin/chats/' + id + '/close', undefined, 'PATCH')
    }
  }
  if (kind === 'application') {
    const path = 'requests/' + id
    switch (action) {
      case 'application': {
        const item = await api.call(path)
        check(item.type === 'ADOPTION')
        return item
      }
      case 'history':
        return api.call(path + '/history')
      case 'search':
        check(text(a, 254))
        windows.main.send('search', a)
        return windows.main.show()
      case 'memo':
        check(text(a))
        return api.call('admin/' + path + '/memo', { memo: a }, 'PATCH')
      case 'schedule':
      case 'decide': {
        const schedule = action === 'schedule'
        check(
          (schedule
            ? ['VISIT', 'REVIEW']
            : ['APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED']
          ).includes(a),
        )
        check((b === undefined || text(b)) && (c === undefined || text(c, 40)))
        const result = await api.call(
          'admin/' + path + (schedule ? '/schedule' : ''),
          schedule ? { stage: a, reply: b, visitAt: c } : { status: a, reply: b },
          'PATCH',
        )
        windows.main.send('applicationsChanged')
        return result
      }
    }
  }
  check(false)
}

async function start() {
  origin = apiOrigin(process.env.DESKTOP_API_URL)
  saved = new SessionStore(app.getPath('userData'), origin, safeStorage)
  credentials = new CredentialStore(app.getPath('userData'), origin, safeStorage)
  protocol.handle('animal', async (request) => {
    const id = new URL(request.url).hostname
    if (!api || !isId(id)) return new Response(null, { status: 404 })
    const res = await fetch(origin + '/api/animals/' + id + '/image', {
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    })
    return res.ok
      ? new Response(res.body, { headers: { 'Content-Type': 'image/webp' } })
      : new Response(null, { status: 404 })
  })
  windows = new Windows()
  ipcMain.handle('desk', async (event, ...args) => {
    try {
      const sender = windows.sender(event)
      check(sender)
      return { data: await dispatch(sender, ...args) }
    } catch (error) {
      return {
        error:
          error instanceof TypeError || error.name === 'TimeoutError'
            ? '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.'
            : error.message,
      }
    }
  })
  windows.main.win.once('closed', () => {
    endSession(undefined, true)
    app.quit()
  })
  app.on('second-instance', () => windows.main.show())
  await windows.main.open()
}

if (!app.requestSingleInstanceLock()) app.quit()
else
  app
    .whenReady()
    .then(start)
    .catch((error) => {
      dialog.showErrorBox('포근 관리자', error.message)
      app.quit()
    })
