import { createHash } from 'node:crypto'

export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('render:html', (html, { event }) => {
    setResponseHeaders(event, {
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    })
    if (import.meta.dev) return

    const { public: config, apiBaseUrl } = useRuntimeConfig(event)
    const socket = new URL(config.socketUrl || apiBaseUrl)
    socket.protocol = socket.protocol === 'https:' || socket.protocol === 'wss:' ? 'wss:' : 'ws:'

    // Only trust Nuxt's import map and runtime config, never scripts in the page body.
    const scripts = [
      html.head.join('').match(/<script type="importmap">(.*?)<\/script>/s)?.[1],
      html.bodyAppend.join('').match(/<script>(window\.__NUXT__=.*?)<\/script>/s)?.[1],
    ]
    const hashes = scripts.flatMap((source) =>
      source ? ["'sha256-" + createHash('sha256').update(source).digest('base64') + "'"] : [],
    )
    setResponseHeader(
      event,
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' " + hashes.join(' '),
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self' " + socket.origin,
        "object-src 'none'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
      ].join('; '),
    )
  })
})
