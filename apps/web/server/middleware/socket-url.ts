export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event)
  if (!config.public.socketUrl) config.public.socketUrl = new URL(config.apiBaseUrl).origin
})
