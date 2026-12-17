import { center, feedback, type ManagedMember } from '~/services/center'

type Change = { member: ManagedMember; action: 'suspend' | 'restore' | 'promote' | 'demote' }
export function useMemberManagement() {
  const account = useAccountStore()
  const members = ref<ManagedMember[]>([])
  const total = ref(0)
  const pages = ref(0)
  const page = ref(1)
  const search = ref('')
  const appliedSearch = ref('')
  const loading = ref(false)
  const saving = ref(false)
  const error = ref('')
  const saveError = ref('')
  const change = ref<Change>()
  const superAdmin = computed(() => account.member?.role === 'SUPER_ADMIN')
  function canManage(member: ManagedMember) {
    return (
      account.staff &&
      member.id !== account.member?.id &&
      member.role !== 'SUPER_ADMIN' &&
      (superAdmin.value || member.role === 'USER')
    )
  }
  async function load(target = 1, query = search.value.trim()) {
    if (loading.value) return
    loading.value = true
    error.value = ''
    try {
      const result = await center.members(account.token, target, query)
      members.value = result.items
      total.value = result.total
      pages.value = result.totalPages
      page.value = target
      appliedSearch.value = query
    } catch (e) {
      error.value = feedback(e)
    } finally {
      loading.value = false
    }
  }
  function confirm(member: ManagedMember, action: Change['action']) {
    saveError.value = ''
    change.value = { member, action }
  }
  async function save() {
    if (!change.value || saving.value) return
    const { member, action } = change.value
    saving.value = true
    saveError.value = ''
    try {
      const updated =
        action === 'suspend' || action === 'restore'
          ? await center.suspend(account.token, member.id, action === 'suspend')
          : await center.setRole(account.token, member.id, action === 'promote' ? 'ADMIN' : 'USER')
      Object.assign(member, updated)
      change.value = undefined
    } catch (e) {
      saveError.value = feedback(e)
    } finally {
      saving.value = false
    }
  }
  onMounted(() => load())
  return {
    members,
    total,
    pages,
    page,
    search,
    appliedSearch,
    loading,
    saving,
    error,
    saveError,
    change,
    superAdmin,
    canManage,
    load,
    confirm,
    save,
  }
}
