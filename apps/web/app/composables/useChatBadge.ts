import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
import type { Socket } from 'socket.io-client'
import { center } from '~/services/center'

export function useChatBadge() {
  const account = useAccountStore()
  const site = useSiteStore()
  const route = useRoute()
  const visibility = useDocumentVisibility()
  const socketUrl = useRuntimeConfig().public.socketUrl
  const token = computed(() => (account.member && !account.staff ? account.token : ''))
  let socket: Socket | undefined
  let version = 0
  let lastSync = 0
  async function refresh() {
    if (!token.value || visibility.value !== 'visible') return
    const current = ++version
    try {
      const [{ unread }, notices] = await Promise.all([
        center.unreadChats(token.value),
        center.notices(token.value, 1, 1),
      ])
      if (current !== version) return
      site.unreadChats = unread
      site.unreadNotices = notices.unread
      if (route.path === '/notifications') site.noticeVersion++
      lastSync = Date.now()
    } catch {
      // Keep the last confirmed count until the next refresh.
      if (current === version) lastSync = 0
    }
  }
  watch(
    token,
    async (session, previous, cleanup) => {
      if (session !== previous) site.unreadChats = 0
      if (!session) return
      let stopped = false
      cleanup(() => {
        stopped = true
        version++
        socket?.disconnect()
        socket = undefined
        site.inboxLive = false
      })
      void refresh()
      const { io } = await import('socket.io-client')
      if (stopped) return
      socket = io(socketUrl, { transports: ['websocket'], auth: { token: session } })
      socket.on('connect', () =>
        socket?.emit('chat:watch-inbox', {}, (ack: { data?: { watching: boolean } }) => {
          if (stopped) return
          site.inboxLive = !!ack?.data?.watching
          site.inboxVersion++
          void refresh()
        }),
      )
      socket.on('disconnect', () => {
        site.inboxLive = false
      })
      socket.on('chat:unread-changed', () => {
        site.inboxVersion++
        void refresh()
      })
    },
    { immediate: true },
  )
  watch(visibility, refresh)
  useIntervalFn(() => {
    if (!socket?.connected || Date.now() - lastSync >= 60000) void refresh()
  }, 6000)
}
