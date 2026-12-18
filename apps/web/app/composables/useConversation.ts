import { onMounted, onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { center, feedback, useAccountStore, useChatEvents } from '~/services/workspace'
import { useDocumentVisibility, useWindowFocus } from '@vueuse/core'
import type { ChatMessage, ChatRoom } from '~/services/center'

export function useConversation(
  room: () => ChatRoom,
  draft: Ref<string>,
  started: (message: ChatMessage) => void,
  refresh: () => void,
  requireFocus = false,
) {
  const account = useAccountStore()
  const token = account.token
  const self = account.member!.id
  const { id, animalId, applicantId } = room()
  // In the staff view all agents' messages belong on the center's side.
  const isOutgoing = (senderId: string) =>
    applicantId ? senderId !== applicantId : senderId === self
  const visibility = useDocumentVisibility()
  const focused = requireFocus ? useWindowFocus() : ref(true)
  const messages = ref<ChatMessage[]>([])
  const greeting = ref(room().greeting)
  const error = ref('')
  const sending = ref(false)
  const loading = ref(!!id)
  const atBottom = ref(true)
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
    if (stopped || !focused.value || !atBottom.value || visibility.value !== 'visible' || !id)
      return
    if (room().canManage === false) return
    const last = messages.value.findLast((m) => !isOutgoing(m.senderId) && !m.readAt)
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
  watch([visibility, atBottom, focused, () => room().canManage], () => void markRead())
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
    if (!body || sending.value || stopped || room().canManage === false) return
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
  onMounted(() => void sync())
  useChatEvents(id, token, {
    sync,
    refresh,
    read({ readerId, throughId, readAt }) {
      if (isOutgoing(readerId)) return
      for (const message of messages.value) {
        if (message.id <= throughId && isOutgoing(message.senderId) && !message.readAt)
          message.readAt = readAt
      }
    },
  })
  onBeforeUnmount(() => {
    stopped = true
  })
  return {
    isOutgoing,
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
