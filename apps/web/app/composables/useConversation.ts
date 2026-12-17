import type { Socket } from 'socket.io-client'
import { useDocumentVisibility } from '@vueuse/core'
import { center, feedback, type ChatMessage, type ChatRoom } from '~/services/center'

export function useConversation(
  room: () => ChatRoom,
  draft: Ref<string>,
  started: (message: ChatMessage) => void,
  refresh: () => void,
) {
  const account = useAccountStore()
  const token = account.token
  const self = account.member!.id
  const { id, animalId } = room()
  const socketUrl = useRuntimeConfig().public.socketUrl
  const visibility = useDocumentVisibility()
  const messages = ref<ChatMessage[]>([])
  const greeting = ref(room().greeting)
  const error = ref('')
  const sending = ref(false)
  const loading = ref(!!id)
  const atBottom = ref(true)
  let socket: Socket | undefined
  let stopped = false
  let fetching = false
  let queued = false
  const hasOlder = ref(false)
  const loadingOlder = ref(false)
  async function older() {
    if (!hasOlder.value || loadingOlder.value || !messages.value.length) return
    loadingOlder.value = true
    try {
      const page = await center.messages(token, id, 0, messages.value[0]!.id)
      if (stopped) return
      messages.value.unshift(...page.items)
      hasOlder.value = page.hasMore
    } catch (e) {
      error.value = feedback(e)
    } finally {
      loadingOlder.value = false
    }
  }
  let cursor = 0
  let pending: { id: string; body: string } | undefined
  let readThrough = 0
  async function markRead() {
    if (stopped || !atBottom.value || visibility.value !== 'visible' || !id) return
    const last = messages.value.findLast((m) => m.senderId !== self && !m.readAt)
    if (!last || last.id <= readThrough) return
    readThrough = last.id
    try {
      await center.read(token, id, last.id)
      if (!stopped) refresh()
    } catch (e) {
      if (readThrough === last.id) readThrough = 0
      error.value = feedback(e)
    }
  }
  watch([visibility, atBottom], () => void markRead())
  // Fetch by cursor after every join or notification to cover missed events.
  async function sync() {
    if (stopped || !id) return
    if (fetching) {
      queued = true
      return
    }
    fetching = true
    try {
      do {
        queued = false
        const initial = cursor === 0
        const page = await center.messages(token, id, cursor, initial ? 0 : undefined)
        if (stopped) return
        if (initial) {
          greeting.value = page.greeting ?? undefined
          hasOlder.value = page.hasMore
        }
        messages.value.push(...page.items)
        cursor = page.nextAfter
        if (!initial && page.hasMore) queued = true
      } while (queued)
      await markRead()
    } catch (e) {
      error.value = feedback(e)
    } finally {
      loading.value = false
      fetching = false
      if (queued) void sync()
    }
  }
  async function send() {
    const body = draft.value.trim()
    if (!body || sending.value || stopped) return
    sending.value = true
    error.value = ''
    try {
      if (pending?.body !== body) pending = { id: crypto.randomUUID(), body }
      const message = id
        ? await center.send(token, id, body, pending.id)
        : await center.startChat(token, animalId, body, pending.id, greeting.value?.id)
      if (stopped) return
      pending = undefined
      draft.value = ''
      if (!id) {
        started(message)
        return
      }
      atBottom.value = true
      await sync()
      refresh()
    } catch (e) {
      error.value = feedback(e)
    } finally {
      sending.value = false
    }
  }
  watch(
    () => room().lastId,
    (last) => {
      if (last > cursor) void sync()
    },
  )
  onMounted(async () => {
    if (!id) return
    void sync()
    const { io } = await import('socket.io-client')
    if (stopped) return
    socket = io(socketUrl, { transports: ['websocket'], auth: { token } })
    socket.on('connect', () => socket?.emit('chat:join', { requestId: id }, sync))
    socket.on('chat:closed', refresh)
    socket.on('chat:message', () => {
      void sync()
      refresh()
    })
    socket.on('chat:read', ({ readerId, throughId, readAt }) => {
      if (readerId === self) return
      for (const message of messages.value) {
        if (message.id <= throughId && message.senderId === self && !message.readAt)
          message.readAt = readAt
      }
    })
  })
  onBeforeUnmount(() => {
    stopped = true
    socket?.disconnect()
  })
  return {
    older,
    loadingOlder,
    hasOlder,
    greeting,
    messages,
    error,
    sending,
    loading,
    atBottom,
    send,
    sync,
  }
}
