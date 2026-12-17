import { defineStore } from 'pinia'
import type { Animal, RequestType } from '~/services/center'
import { center, feedback } from '~/services/center'
import { EXAMPLE_ANIMALS } from '~/utils/animals'

const FAVORITES_STORAGE_KEY = 'pogeun.favorites'

type Panel = 'login' | 'signup' | 'recover' | 'animal' | 'apply' | 'success'
export const useSiteStore = defineStore('site', () => {
  const busy = ref(false)
  const closing = ref(false)
  const panel = ref<Panel | null>(null)
  const selected = ref<Animal | null>(null)
  const intent = ref<RequestType | null>(null)
  const localFavorites = ref<string[]>([])
  const serverFavorites = ref<string[]>([])
  const favorites = computed(() => [
    ...new Set([...serverFavorites.value, ...localFavorites.value]),
  ])
  const unreadChats = ref(0)
  const unreadNotices = ref(0)
  const noticeVersion = ref(0)
  const inboxLive = ref(false)
  const inboxVersion = ref(0)
  const favoriteError = ref('')
  const saving = ref(false)
  const account = useAccountStore()
  let version = 0
  function storageKey() {
    return account.token && account.member
      ? `${FAVORITES_STORAGE_KEY}.examples.${account.member.id}`
      : FAVORITES_STORAGE_KEY
  }
  function restore() {
    localFavorites.value = []
    if (account.token && account.staff) return
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey()) || '[]')
      if (!Array.isArray(saved)) return
      localFavorites.value = account.token
        ? EXAMPLE_ANIMALS.filter((animal) => saved.includes(animal.id)).map((animal) => animal.id)
        : saved.filter((id): id is string => typeof id === 'string')
    } catch {
      /* blocked storage */
    }
  }
  function persistLocal(ids: string[]) {
    localFavorites.value = ids
    try {
      localStorage.setItem(storageKey(), JSON.stringify(ids))
    } catch {
      /* in-memory only */
    }
  }
  function isFavorite(animal: Animal) {
    const ids = !account.token || animal.example ? localFavorites : serverFavorites
    return ids.value.includes(animal.id)
  }
  async function loadFavorites() {
    const token = account.token
    if (!token || account.staff || saving.value) return
    const current = ++version
    try {
      const list = await center.favorites(token)
      if (token === account.token && version === current) serverFavorites.value = list
    } catch (e) {
      if (token === account.token) favoriteError.value = feedback(e)
    }
  }
  watch(
    () => account.token,
    () => {
      favoriteError.value = ''
      serverFavorites.value = []
      restore()
      unreadNotices.value = 0
      saving.value = false
      void loadFavorites()
    },
    { flush: 'sync' },
  )
  async function toggle(animal: Animal) {
    if (!account.showMemberActions) return
    favoriteError.value = ''
    const { id } = animal
    const token = account.token
    const save = !isFavorite(animal)
    if (!token || animal.example) {
      const ids = localFavorites.value
      persistLocal(save ? [...ids, id] : ids.filter((v) => v !== id))
      return
    }
    if (saving.value) return
    version++
    saving.value = true
    try {
      await center.favorite(token, id, save)
      if (account.token === token) {
        serverFavorites.value = save
          ? [...new Set([...serverFavorites.value, id])]
          : serverFavorites.value.filter((v) => v !== id)
        // Seeded animals can share an ID with an earlier local example.
        if (localFavorites.value.includes(id))
          persistLocal(localFavorites.value.filter((v) => v !== id))
      }
    } catch (e) {
      if (account.token === token) favoriteError.value = feedback(e)
    } finally {
      if (account.token === token) {
        saving.value = false
        void loadFavorites()
      }
    }
  }
  function show(animal: Animal) {
    selected.value = animal
    panel.value = 'animal'
  }
  function apply(type: RequestType) {
    if (!selected.value || selected.value.example) return
    intent.value = type
    if (!useAccountStore().member) panel.value = 'login'
    else return continueIntent()
  }
  function continueIntent() {
    // A guest may sign in as staff after selecting an animal.
    if (useAccountStore().staff) return close()
    if (intent.value === 'INQUIRY' && selected.value) {
      close()
      return navigateTo({ path: '/chat', query: { animal: selected.value.id } })
    }
    if (intent.value === 'ADOPTION') panel.value = 'apply'
    else close()
  }
  function close() {
    // The exit animation still needs the panel and its layout.
    if (panel.value) closing.value = true
  }
  function finishClose() {
    if (!closing.value) return
    closing.value = false
    panel.value = null
    intent.value = null
    selected.value = null
  }
  return {
    busy,
    panel,
    closing,
    selected,
    intent,
    unreadNotices,
    noticeVersion,
    inboxLive,
    inboxVersion,
    favoriteError,
    loadFavorites,
    isFavorite,
    localFavorites,
    serverFavorites,
    favorites,
    unreadChats,
    restore,
    toggle,
    show,
    apply,
    continueIntent,
    close,
    finishClose,
  }
})
