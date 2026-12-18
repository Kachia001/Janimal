import type { Socket } from 'socket.io-client'
export { useAccountStore } from '~/stores/account'
export { center, feedback } from '~/services/center'

export const animalImage = (id: string) => '/api/animals/' + id + '/image'

export function useRequestContext() {
  const { request } = useRoute().query
  return {
    initial: typeof request === 'string' ? request : undefined,
    refresh: () => refreshNuxtData('animals'),
  }
}

export type ChatEvents = {
  sync: () => void
  refresh: () => void
  read: (data: { readerId: string; throughId: number; readAt: string }) => void
}
export function useChatEvents(id: string, token: string, { sync, refresh, read }: ChatEvents) {
  const socketUrl = useRuntimeConfig().public.socketUrl
  let socket: Socket | undefined
  let stopped = false
  onMounted(async () => {
    if (!id) return
    const { io } = await import('socket.io-client')
    if (stopped) return
    socket = io(socketUrl, { transports: ['websocket'], auth: { token } })
    socket.on('connect', () => socket?.emit('chat:join', { requestId: id }, sync))
    socket.on('chat:closed', refresh)
    socket.on('chat:message', () => {
      void sync()
      refresh()
    })
    socket.on('chat:read', read)
  })
  onBeforeUnmount(() => {
    stopped = true
    socket?.disconnect()
  })
}
