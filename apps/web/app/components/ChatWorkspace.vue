<script setup lang="ts">
import { watchDebounced } from '@vueuse/core'
import { useChatRooms } from '~/composables/useChatRooms'
import { MessageCirclePlus, Search, RefreshCw } from '@lucide/vue'
import { chatPreviewTime } from '~/utils/chatTime'
import type { ChatMessage } from '~/services/center'

const CENTER_NAME = '포근 동물보호센터'

const props = defineProps<{ staff?: boolean }>()
const {
  page,
  pages,
  search: query,
  rooms,
  selected,
  pending,
  loading,
  error,
  animalError,
  refresh,
  select,
} = useChatRooms(props.staff)
const route = useRoute()
const search = ref('')
const drafts = reactive<Record<string, string>>({})
watchDebounced(
  search,
  (value) => {
    query.value = value
    page.value = 1
    void refresh()
  },
  { debounce: 250 },
)
const matches = rooms
const unread = computed(() => rooms.value.reduce((total, r) => total + r.unread, 0))
const target = computed(
  () =>
    selected.value ||
    (pending.value && {
      id: '',
      greeting: pending.value.greeting,
      animalName: pending.value.name,
      animalId: pending.value.id,
      contact: CENTER_NAME,
      status: 'PENDING' as const,
      lastMessage: '',
      lastId: 0,
      updatedAt: '',
      unread: 0,
      readThrough: 0,
    }),
)
async function started(message: ChatMessage) {
  const current = target.value
  if (!current || current.id) return
  rooms.value.unshift({
    ...current,
    id: message.requestId,
    lastMessage: message.message,
    lastId: message.id,
    updatedAt: message.createdAt,
  })
  await select(message.requestId, true)
  await refresh()
}
</script>
<template>
  <section
    :class="{ 'admin-chat': staff }"
    class="chat-shell grid min-w-0 overflow-hidden rounded-3xl border bg-white shadow-[0_8px_36px_rgba(48,36,19,0.05)] md:grid-cols-[minmax(290px,32%)_minmax(0,1fr)]"
  >
    <aside class="min-h-0 min-w-0 flex-col md:flex md:border-r" :class="target ? 'hidden' : 'flex'">
      <div class="space-y-4 px-5 pt-6 pb-4">
        <div class="flex items-center gap-2">
          <h2 v-if="staff" class="text-lg font-bold">대화 목록</h2>
          <h1 v-else class="text-2xl font-bold tracking-tight">1:1 채팅</h1>
          <span v-if="unread" title="이 페이지의 읽지 않은 메시지" class="font-bold text-primary">
            {{ unread }}
          </span>
          <button
            type="button"
            class="ml-auto rounded-full p-2 text-muted-foreground hover:bg-muted"
            aria-label="대화 목록 새로고침"
            @click="refresh"
          >
            <RefreshCw class="size-4.5" />
          </button>
          <NuxtLink
            v-if="!staff"
            to="/animals"
            aria-label="새 문의 시작"
            title="새 문의 시작"
            class="rounded-full bg-secondary p-2.5 text-secondary-foreground"
          >
            <MessageCirclePlus class="size-5" />
          </NuxtLink>
        </div>
        <label class="relative block">
          <Search class="absolute top-3 left-3.5 size-4 text-muted-foreground" />
          <UiInput
            v-model="search"
            maxlength="100"
            type="search"
            aria-label="대화 검색"
            placeholder="이름이나 최근 메시지 검색"
            class="h-10 rounded-xl border-none bg-muted pl-10 shadow-none"
          />
        </label>
      </div>
      <div
        data-lenis-prevent
        class="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-2 pb-3"
      >
        <p v-if="error || animalError" role="alert" class="notice">{{ error || animalError }}</p>
        <p v-else-if="loading" class="p-6 text-center text-sm text-muted-foreground">
          대화를 불러오고 있어요.
        </p>
        <div
          v-if="pending"
          class="flex w-full items-center gap-3 rounded-2xl bg-accent p-3 text-left"
          aria-current="true"
        >
          <ChatCenterAvatar class="size-12" />
          <span class="min-w-0">
            <strong class="block truncate">{{ CENTER_NAME }}</strong>
            <span class="mt-1 block truncate text-sm text-secondary-foreground">
              {{ pending.name }} 문의 · 새 대화
            </span>
          </span>
        </div>
        <button
          v-for="room in matches"
          :key="room.id"
          :aria-current="room.id === selected?.id ? 'true' : undefined"
          class="flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-muted aria-current:bg-accent"
          @click="select(room.id)"
        >
          <ChatAvatar v-if="staff" :id="room.animalId" class="size-12" />
          <ChatCenterAvatar v-else class="size-12" />
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2">
              <strong class="truncate">
                {{ staff ? room.animalName + ' · ' + room.contact : room.contact }}
              </strong>
              <time class="ml-auto shrink-0 text-xs text-muted-foreground">
                {{ chatPreviewTime(room.updatedAt) }}
              </time>
            </span>
            <span class="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              <span
                v-if="!staff"
                class="max-w-[48%] shrink-0 truncate rounded-md bg-secondary px-1.5 py-0.5 text-xs font-semibold text-secondary-foreground"
              >
                {{ room.animalName }} 문의
              </span>
              <span class="truncate">
                <template v-if="room.status === 'CLOSED'">종료된 상담</template>
                <template v-else-if="room.status === 'CANCELLED'">취소된 문의</template>
                <template v-else-if="drafts[room.id] && room.id !== selected?.id">
                  작성 중 · {{ drafts[room.id] }}
                </template>
                <template v-else>{{ room.lastMessage }}</template>
              </span>
              <span
                v-if="room.unread"
                class="ml-auto min-w-5 shrink-0 rounded-full bg-primary px-1.5 text-center text-xs leading-5 font-bold text-white"
              >
                {{ room.unread }}
              </span>
            </span>
          </span>
        </button>
        <div
          v-if="!loading && !matches.length && !pending && !error"
          class="space-y-4 px-3 py-10 text-center text-sm text-muted-foreground"
        >
          <p>{{ search ? '검색 결과가 없습니다.' : '아직 대화가 없어요.' }}</p>
          <NuxtLink
            v-if="!staff && !search"
            class="inline-block font-semibold text-secondary-foreground"
            to="/animals"
          >
            동물 선택하고 문의하기
          </NuxtLink>
        </div>
      </div>
      <div v-if="pages > 1" class="flex items-center justify-center gap-3 border-t p-2 text-sm">
        <UiButton variant="ghost" :disabled="page === 1" @click="page--">이전</UiButton>
        {{ page }} / {{ pages }}
        <UiButton variant="ghost" :disabled="page === pages" @click="page++">다음</UiButton>
      </div>
    </aside>
    <InquiryChat
      v-if="target"
      :key="target.id || target.animalId"
      v-model:draft="drafts[target.id || target.animalId]"
      :room="target"
      :staff="staff"
      @back="select(undefined, true)"
      @started="started"
      @refresh="refresh"
    />
    <div
      v-else
      class="hidden flex-col items-center justify-center gap-3 bg-[#faf9f6] text-center md:flex"
    >
      <ChatCenterAvatar class="mb-2 size-20" />
      <h2 class="text-xl font-bold">{{ staff ? '1:1 상담' : CENTER_NAME }}</h2>
      <p class="text-sm text-muted-foreground">
        <span v-if="animalError">{{ animalError }}</span>
        <span v-else-if="error">{{ error }}</span>
        <span v-else-if="route.query.room && !loading">열 수 없는 대화입니다.</span>
        <span v-else-if="rooms.length">목록에서 대화를 선택해 주세요.</span>
        <span v-else-if="staff">새 문의가 도착하면 목록에 표시됩니다.</span>
        <span v-else>궁금한 동물을 선택해 센터와 대화를 시작해 보세요.</span>
      </p>
      <UiButton v-if="!staff" as-child class="mt-3 rounded-full px-6">
        <NuxtLink to="/animals">동물 만나기</NuxtLink>
      </UiButton>
    </div>
  </section>
</template>
<style scoped>
.chat-shell {
  height: min(780px, calc(100dvh - 144px));
  grid-template-rows: minmax(0, 1fr);
}
@media (max-width: 639px) {
  .chat-shell {
    height: calc(100dvh - 100px);
    border-radius: 1.1rem;
  }
}
.chat-shell.admin-chat {
  height: calc(100dvh - 96px);
  min-height: 380px;
  border-radius: 1.125rem;
}
@media (min-width: 640px) {
  .chat-shell.admin-chat {
    height: calc(100dvh - 136px);
  }
}
@media (min-width: 1280px) {
  .chat-shell.admin-chat {
    height: calc(100dvh - 160px);
  }
}
</style>
