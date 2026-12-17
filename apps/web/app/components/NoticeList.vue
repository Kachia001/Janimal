<script setup lang="ts">
import { center, feedback, type Notice } from '~/services/center'
import { progressLabel } from '~/utils/applications'
const account = useAccountStore()
const site = useSiteStore()
const items = ref<Notice[]>([])
const page = ref(1)
const pages = ref(0)
const error = ref('')
const busy = ref(false)
let version = 0
async function load(next = page.value) {
  const current = ++version
  const token = account.token
  try {
    const data = await center.notices(token, next)
    if (current !== version || token !== account.token) return
    error.value = ''
    items.value = data.items
    pages.value = data.totalPages
    page.value = next
    site.unreadNotices = data.unread
  } catch (e) {
    error.value = feedback(e)
  }
}
async function read(item?: Notice) {
  if (busy.value) return
  busy.value = true
  try {
    if (!item?.readAt) await center.readNotice(account.token, item?.id)
    await load()
    if (item)
      await navigateTo(
        item.type === 'INQUIRY'
          ? { path: '/chat', query: { room: item.requestId } }
          : { path: '/desktop', query: { request: item.requestId } },
      )
  } catch (e) {
    error.value = feedback(e)
  } finally {
    busy.value = false
  }
}
watch(
  () => site.noticeVersion,
  () => void load(),
  { immediate: true },
)
</script>
<template>
  <div class="grid gap-4">
    <div class="flex items-center justify-between">
      <span>
        읽지 않은 알림
        <strong class="text-primary">{{ site.unreadNotices }}</strong>
        <span>건</span>
      </span>
      <UiButton variant="outline" :disabled="busy || !site.unreadNotices" @click="read()">
        모두 읽음
      </UiButton>
    </div>
    <p v-if="error" role="alert" class="notice">
      {{ error }}
      <button class="underline" @click="load()">다시 불러오기</button>
    </p>
    <p v-else-if="!items.length" class="notice">도착한 알림이 없습니다.</p>
    <button
      v-for="item in items"
      :key="item.id"
      :disabled="busy"
      class="grid gap-2 rounded-2xl border p-5 text-left hover:border-primary"
      :class="!item.readAt ? 'bg-[#fff7ea]' : 'bg-white'"
      @click="read(item)"
    >
      <span class="flex flex-wrap items-center gap-2">
        <strong>
          {{ item.animalName }} ·
          {{
            item.type === 'INQUIRY' && item.status === 'CLOSED' ? '상담 종료' : progressLabel(item)
          }}
        </strong>
        <span v-if="!item.readAt" class="text-xs font-bold text-primary">새 알림</span>
      </span>
      <span v-if="item.visitAt">방문 {{ new Date(item.visitAt).toLocaleString('ko-KR') }}</span>
      <span v-if="item.reply" class="line-clamp-3 whitespace-pre-wrap">{{ item.reply }}</span>
      <time class="text-sm text-muted-foreground">
        {{ new Date(item.createdAt).toLocaleString('ko-KR') }}
      </time>
    </button>
    <div v-if="pages > 1" class="flex items-center justify-center gap-4">
      <UiButton :disabled="page === 1" @click="load(page - 1)">이전</UiButton>
      {{ page }} / {{ pages }}
      <UiButton :disabled="page === pages" @click="load(page + 1)">다음</UiButton>
    </div>
  </div>
</template>
