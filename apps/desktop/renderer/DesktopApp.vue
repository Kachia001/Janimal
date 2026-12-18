<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { PawPrint, X, MessageCircle } from '@lucide/vue'
import RequestInbox from '~/components/RequestInbox.vue'
import { desk, run, state } from './workspace'
import ChatDetail from './ChatDetail.vue'
import LoginForm from './LoginForm.vue'
import MainDesk from './MainDesk.vue'

const busy = ref(false)
const error = ref('')
const titles = {
  main: '포근 관리자',
  chat: '1:1 문의 응대',
  application: '입양 신청',
  popup: '새 문의',
}
document.title = titles[state.kind]

async function restore() {
  if (!state.hasSession || busy.value) return
  busy.value = true
  error.value = ''
  try {
    const user = await run('restore')
    state.hasSession = false
    if (user) state.user = user
    else error.value = '저장된 로그인이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.'
  } catch {
    error.value = '저장된 로그인을 확인할 수 없습니다. 연결을 확인하고 다시 시도해 주세요.'
  } finally {
    busy.value = false
  }
}
onMounted(restore)

async function logout() {
  error.value = ''
  await run('logout')
  state.hasSession = false
  state.user = undefined
  state.live = false
}
onBeforeUnmount(
  desk.onExpired((message) => {
    state.hasSession = false
    state.user = undefined
    state.live = false
    error.value = message
  }),
)
</script>
<template>
  <div
    v-if="state.kind === 'popup' && state.preview"
    class="relative h-dvh border-l-4 border-primary bg-white"
  >
    <button class="flex size-full gap-3 px-4 py-4 text-left hover:bg-accent" @click="run('view')">
      <span class="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
        <MessageCircle class="size-5 fill-current" />
      </span>
      <span class="grid min-w-0 flex-1 gap-0.5">
        <span class="text-xs font-bold text-secondary-foreground">포근 · 새 1:1 문의</span>
        <strong class="truncate pr-4">
          {{ state.preview.name }} · {{ state.preview.contact }}
        </strong>
        <span class="line-clamp-2 text-sm leading-5 text-muted-foreground">
          {{ state.preview.message }}
        </span>
      </span>
    </button>
    <button
      aria-label="알림 닫기"
      class="absolute top-2 right-2 rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
      @click="run('dismiss')"
    >
      <X class="size-4" />
    </button>
  </div>
  <ChatDetail v-else-if="state.kind === 'chat'" />
  <main v-else-if="state.kind === 'application'" class="min-h-dvh bg-muted p-4">
    <RequestInbox staff :detail-id="state.id" @history="run('search', $event)" />
  </main>
  <MainDesk v-else-if="state.user" @logout="logout" />
  <main v-else class="grid min-h-dvh place-items-center bg-[#faf9f6] p-6">
    <section v-if="state.hasSession" class="grid max-w-sm justify-items-center gap-5 text-center">
      <PawPrint class="size-9 -rotate-12 fill-current text-primary" />
      <p v-if="busy" role="status">로그인 정보를 확인하고 있습니다.</p>
      <template v-else>
        <p role="alert" class="text-sm">{{ error }}</p>
        <div class="flex gap-2">
          <UiButton variant="outline" @click="logout">로그인 유지 해제</UiButton>
          <UiButton @click="restore">다시 시도</UiButton>
        </div>
      </template>
    </section>
    <LoginForm v-else v-model:error="error" />
  </main>
</template>
