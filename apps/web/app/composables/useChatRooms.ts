import type { Socket } from 'socket.io-client'
import { useDocumentVisibility, useIntervalFn, useDebounceFn } from '@vueuse/core'
import { center, feedback, type ChatRoom, type Animal, type ChatGreeting } from '~/services/center'

export function useChatRooms(staff: boolean) {
  const account = useAccountStore()
  const route = useRoute()
  const router = useRouter()
  const token = account.token
  const site = useSiteStore()
  const socketUrl = useRuntimeConfig().public.socketUrl
  let socket: Socket | undefined
  const page = ref(1)
  const pages = ref(0)
  const search = ref('')
  const outside = ref<ChatRoom>()
  const rooms = ref<ChatRoom[]>([])
  const animal = ref<Animal & { greeting: ChatGreeting }>()
  const loading = ref(true)
  const error = ref('')
  const visibility = useDocumentVisibility()
  const animalId = computed(() =>
    !staff && typeof route.query.animal === 'string' ? route.query.animal : '',
  )
  const selected = computed(() => {
    if (
      outside.value &&
      (route.query.room === outside.value.id ||
        (!route.query.room &&
          outside.value.animalId === animalId.value &&
          ACTIVE_CHAT_STATUSES.includes(outside.value.status)))
    )
      return outside.value
    if (route.query.room) return rooms.value.find((r) => r.id === route.query.room)
    if (!animalId.value) return
    return rooms.value.find(
      (r) => r.animalId === animalId.value && ACTIVE_CHAT_STATUSES.includes(r.status),
    )
  })
  const pending = computed(() =>
    !selected.value && animal.value?.id === animalId.value ? animal.value : undefined,
  )
  function select(id?: string, replace = false) {
    const target = { path: route.path, query: id ? { room: id } : {} }
    return replace ? router.replace(target) : router.push(target)
  }
  let fetching = false
  let queued = false
  let stopped = false
  async function refresh() {
    if (stopped) return
    if (fetching) {
      queued = true
      return
    }
    fetching = true
    try {
      const current = page.value
      const query = search.value.trim()
      const result = await center.chats(token, staff, current, 30, query ? { q: query } : {})
      const id = typeof route.query.room === 'string' ? route.query.room : ''
      const animal = animalId.value
      let extra: ChatRoom | undefined
      if (id && !result.items.some((r) => r.id === id)) {
        extra = (await center.chats(token, staff, 1, 1, { room: id })).items[0]
      } else if (
        !id &&
        animal &&
        !result.items.some((r) => r.animalId === animal && ACTIVE_CHAT_STATUSES.includes(r.status))
      ) {
        extra = (await center.chats(token, staff, 1, 1, { animal })).items[0]
      }
      if (stopped || current !== page.value || query !== search.value.trim()) return
      outside.value = extra
      rooms.value = result.items
      pages.value = result.totalPages
      if (page.value > 1 && page.value > pages.value) page.value = Math.max(1, pages.value)
      error.value = ''
    } catch (e) {
      error.value = feedback(e)
    } finally {
      fetching = false
      loading.value = false
      if (queued) {
        queued = false
        void refresh()
      }
    }
  }
  const animalError = ref('')
  watch(
    [animalId, loading, error],
    async ([id, busy], _, cleanup) => {
      animal.value = undefined
      animalError.value = ''
      if (!id || busy || error.value || route.query.room) return
      if (selected.value) {
        await select(selected.value.id, true)
        return
      }
      let obsolete = false
      cleanup(() => {
        obsolete = true
      })
      try {
        const [result, greeting] = await Promise.all([center.animal(id), center.greeting(token)])
        if (!obsolete) animal.value = { ...result, greeting }
      } catch (e) {
        if (!obsolete) animalError.value = feedback(e)
      }
    },
    { immediate: true },
  )
  watch(page, () => void refresh())
  watch(
    () => route.query.room,
    () => void refresh(),
  )
  watch(
    animalId,
    () => {
      loading.value = true
      void refresh()
    },
    { flush: 'sync' },
  )
  const invalidate = useDebounceFn(() => {
    if (visibility.value === 'visible') void refresh()
  }, 250)
  watch(
    () => site.inboxVersion,
    () => {
      if (!staff) void invalidate()
    },
  )
  onMounted(async () => {
    void refresh()
    if (!staff) return
    const { io } = await import('socket.io-client')
    if (stopped) return
    socket = io(socketUrl, { transports: ['websocket'], auth: { token } })
    socket.on('connect', () => socket?.emit('chat:watch-staff', {}, invalidate))
    socket.on('chat:rooms-changed', invalidate)
    socket.on('disconnect', () => {
      lastPoll = 0
    })
  })
  onBeforeUnmount(() => {
    stopped = true
    socket?.disconnect()
  })
  watch(visibility, (v) => {
    if (v === 'visible') void refresh()
  })
  // Periodically reconcile missed events, including updates on other instances.
  let lastPoll = 0
  useIntervalFn(() => {
    const live = staff ? socket?.connected : site.inboxLive
    if (visibility.value === 'visible' && (!live || Date.now() - lastPoll >= 30000)) {
      lastPoll = Date.now()
      void refresh()
    }
  }, 6000)
  return {
    page,
    pages,
    search,
    rooms,
    selected,
    pending,
    loading,
    error,
    animalError,
    refresh,
    select,
  }
}
