export default defineEventHandler(async (event) => {
  const { apiBaseUrl } = useRuntimeConfig(event)
  const upstream = new URL('/api/health', apiBaseUrl)

  setResponseHeader(event, 'Cache-Control', 'no-store')

  try {
    return await $fetch(upstream.toString(), { timeout: 3000, retry: 0 })
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'NestJS API unavailable' })
  }
})
