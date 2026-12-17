import { defineStore } from 'pinia'
import { center, type Member } from '~/services/center'

const SESSION_STORAGE_KEY = 'pogeun.session'

export const useAccountStore = defineStore('account', () => {
  const token = ref('')
  const member = ref<Member | null>(null)
  const ready = ref(false)
  const passwordChanged = ref(false)
  const staff = computed(
    () => member.value?.role === 'ADMIN' || member.value?.role === 'SUPER_ADMIN',
  )
  const showMemberActions = computed(() => ready.value && !staff.value)
  const sessionMessage = ref('')
  function expire() {
    clear()
    sessionMessage.value = '로그인이 만료되었습니다. 다시 로그인해 주세요.'
  }
  async function withdraw(password: string) {
    await center.withdraw(token.value, password)
    clear()
    sessionMessage.value = '탈퇴가 완료되었습니다.'
  }
  function clear() {
    member.value = null
    token.value = ''
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY)
    } catch {
      /* storage unavailable */
    }
  }
  async function restore() {
    try {
      const saved = sessionStorage.getItem(SESSION_STORAGE_KEY)
      if (saved) {
        const user = await center.me(saved)
        member.value = user
        token.value = saved
      }
    } catch (e) {
      if ((e as { status?: number }).status === 401) expire()
      else sessionMessage.value = '계정 확인에 실패했습니다. 잠시 후 새로고침해 주세요.'
    } finally {
      ready.value = true
    }
  }
  async function login(email: string, password: string) {
    const result = await center.login({ email, password })
    sessionMessage.value = ''
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY, result.accessToken)
    } catch {
      /* in-memory only */
    }
    passwordChanged.value = false
    member.value = result.user
    token.value = result.accessToken
  }
  async function rename(name: string) {
    const saved = await center.rename(token.value, name)
    if (saved.id === member.value?.id) member.value = saved
  }
  async function changePassword(current: string, next: string) {
    await center.changePassword(token.value, current, next)
    // The API revokes all sessions after a password change.
    passwordChanged.value = true
    clear()
  }
  async function logout() {
    try {
      await center.logout(token.value)
    } finally {
      clear()
    }
  }
  return {
    expire,
    withdraw,
    sessionMessage,
    token,
    member,
    ready,
    staff,
    showMemberActions,
    restore,
    login,
    rename,
    changePassword,
    passwordChanged,
    logout,
  }
})
