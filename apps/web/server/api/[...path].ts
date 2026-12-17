// Forward only supported Nest resources. Never forward browser cookies or host headers.
export default defineEventHandler(async (event) => {
  const { pathname, search } = getRequestURL(event)
  if (
    !/^\/api\/(auth|animals|requests|admin|chats|notifications|favorites)(\/[\w-]+)*$/.test(
      pathname,
    )
  ) {
    throw createError({ statusCode: 404 })
  }
  const url = new URL(pathname + search, useRuntimeConfig(event).apiBaseUrl)
  const headers = new Headers()
  const auth = getHeader(event, 'authorization')
  if (auth) headers.set('authorization', auth)
  const body = ['POST', 'PATCH', 'DELETE'].includes(event.method)
    ? await readRawBody(event)
    : undefined
  if (body) headers.set('content-type', 'application/json')
  try {
    const response = await fetch(url, {
      method: event.method,
      headers,
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    })
    setResponseStatus(event, response.status)
    const trace = response.headers.get('x-request-id')
    if (trace) setResponseHeader(event, 'x-request-id', trace)
    setResponseHeader(event, 'cache-control', 'no-store')
    setResponseHeader(
      event,
      'content-type',
      response.headers.get('content-type') || 'application/json',
    )
    return new Uint8Array(await response.arrayBuffer())
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'NestJS API unavailable' })
  }
})
