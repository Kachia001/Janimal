import { defineStore } from 'pinia'
import type { Animal, RequestType } from '~/services/center'
import { center, feedback } from '~/services/center'

const FAVORITES_STORAGE_KEY = 'pogeun.favorites'

type Panel = 'login' | 'signup' | 'recover' | 'animal' | 'apply' | 'success'
export const useSiteStore = defineStore('site', () => {
  const busy = ref(false)
  const closing = ref(false)
  const panel = ref<Panel | null>(null)
  const selected = ref<Animal | null>(null)
  const intent = ref<RequestType | null>(null)
  const favorites = ref<string[]>([])
  const unreadChats = ref(0)
  const unreadNotices = ref(0)
  const noticeVersion = ref(0)
  const inboxLive = ref(false)
  const inboxVersion = ref(0)
  const favoriteError = ref('')
  const saving = ref(false)
  const account = useAccountStore()
  let guest: string[] = []
  let version = 0
  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || '[]')
      if (Array.isArray(saved)) guest = saved.filter((id): id is string => typeof id === 'string')
    } catch {
      /* blocked storage */
    }
    favorites.value = [...guest]
  }
  async function loadFavorites() {
    const token = account.token
    if (!token || account.staff || saving.value) return
    const current = ++version
    try {
      const list = await center.favorites(token)
      if (token === account.token && version === current) favorites.value = list
    } catch (e) {
      if (token === account.token) favoriteError.value = feedback(e)
    }
  }
  watch(
    () => account.token,
    (token) => {
      favoriteError.value = ''
      favorites.value = token ? [] : [...guest]
      unreadNotices.value = 0
      saving.value = false
      void loadFavorites()
    },
    { flush: 'sync' },
  )
  async function toggle(id: string) {
    if (!account.showMemberActions || saving.value) return
    favoriteError.value = ''
    const token = account.token
    const save = !favorites.value.includes(id)
    const next = save ? [...favorites.value, id] : favorites.value.filter((v) => v !== id)
    if (!token) {
      guest = next
      favorites.value = next
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next))
      } catch {
        /* in-memory only */
      }
      return
    }
    version++
    saving.value = true
    try {
      await center.favorite(token, id, save)
      if (account.token === token)
        favorites.value = save
          ? [...new Set([...favorites.value, id])]
          : favorites.value.filter((v) => v !== id)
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
