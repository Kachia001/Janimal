const { io } = require('socket.io-client')

const isId = (value) =>
  typeof value === 'string' &&
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value)

function apiOrigin(value = 'http://127.0.0.1:4000') {
  const url = new URL(value)
  const local =
    url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (
    (!local && url.protocol !== 'https:') ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw new Error('DESKTOP_API_URL에 HTTPS 또는 로컬 HTTP 서버 주소를 설정하세요.')
  return url.origin
}

class Api {
  constructor(origin, expire) {
    this.origin = origin
    this.expire = expire
  }

  async call(path, body, method = body ? 'POST' : 'GET') {
    const response = await fetch(this.origin + '/api/' + path, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(11000),
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(this.token && { Authorization: 'Bearer ' + this.token }),
      },
      body: JSON.stringify(body),
    })
    if (
      this.token &&
      (response.status === 401 ||
        (response.status === 403 && (path === 'auth/me' || path.startsWith('admin/chats?'))))
    )
      this.expire()
    const result = await response.json()
    if (path === 'auth/login' && [400, 401].includes(response.status)) {
      throw new Error('이메일과 비밀번호를 확인해 주세요. 비밀번호는 대소문자를 구분합니다.')
    }
    if (!response.ok) throw new Error(result.message || '요청을 처리하지 못했습니다.')
    return result.data
  }

  async login(email, password) {
    const { accessToken, user, expiresAt } = await this.call('auth/login', { email, password })
    this.token = accessToken
    this.expiresAt = expiresAt
    this.acceptAdmin(user)
  }

  async restore({ token, expiresAt }) {
    this.token = token
    this.expiresAt = expiresAt
    this.acceptAdmin(await this.call('auth/me'))
  }

  acceptAdmin(user) {
    if (!['ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
      this.expire()
      this.logout()
      throw new Error('관리자 계정으로 로그인해 주세요.')
    }
    this.user = user
  }

  logout() {
    void this.call('auth/logout', {}).catch(() => {})
    this.token = undefined
  }

  subscribe(event, input, ready) {
    const socket = io(this.origin, {
      transports: ['websocket'],
      auth: { token: this.token },
      forceNew: true,
    })
    socket.on('connect', () =>
      socket.timeout(8000).emit(event, input, (err, result) => {
        if (!err && result?.data) ready()
        else if (result?.code === 'UNAUTHENTICATED') this.expire()
        else if (result?.code === 'FORBIDDEN' || result?.code === 'NOT_FOUND') socket.disconnect()
        else if (socket.connected) {
          const retry = setTimeout(() => socket.disconnect().connect(), 5000)
          socket.once('disconnect', () => clearTimeout(retry))
        }
      }),
    )
    return socket
  }

  rooms(page = 1, q = '', room = '') {
    const params = new URLSearchParams({ size: '30', page, ...(q && { q }), ...(room && { room }) })
    return this.call('admin/chats?' + params)
  }
}

module.exports = { Api, apiOrigin, isId }
