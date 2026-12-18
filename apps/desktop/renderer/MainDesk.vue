<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { watchDebounced } from '@vueuse/core'
import {
  PawPrint,
  LogOut,
  MessageCircle,
  ClipboardList,
  RefreshCw,
  Search,
  UserRound,
} from '@lucide/vue'
import RequestInbox from '~/components/RequestInbox.vue'
import ChatRoomRow from '~/components/ChatRoomRow.vue'
import { desk, run, state, feedback, type RoomPage } from './workspace'

defineEmits<{ logout: [] }>()
const tabs = [
  { id: 'chat', title: '1:1 문의 응대', icon: MessageCircle },
  { id: 'application', title: '입양 신청', icon: ClipboardList },
] as const
type Tab = (typeof tabs)[number]['id']
const active = ref<Tab>('chat')
const visited = ref(false)
const requests = ref<InstanceType<typeof RequestInbox>>()
const rooms = ref<RoomPage>()
const page = ref(1)
const search = ref('')
const busy = ref(false)
const error = ref('')
const openError = ref('')
let revision = 0

async function load(target = page.value, first?: RoomPage) {
  const current = ++revision
  busy.value = true
  try {
    const q = search.value.trim()
    const result = first && !q && target === 1 ? first : await run('rooms', target, q)
    if (current !== revision) return
    if (target > Math.max(1, result.totalPages)) {
      void load(Math.max(1, result.totalPages))
      return
    }
    page.value = target
    rooms.value = result
    error.value = ''
  } catch (e) {
    if (current === revision) error.value = feedback(e)
  } finally {
    if (current === revision) busy.value = false
  }
}
async function open(kind: Tab, id: string) {
  openError.value = ''
  try {
    await run('open', kind, id)
  } catch (e) {
    openError.value = feedback(e)
  }
}
function select(tab: Tab) {
  active.value = tab
  if (tab === 'application') {
    if (visited.value) void requests.value?.load()
    visited.value = true
  }
}
watchDebounced(search, () => load(1), { debounce: 250 })
onMounted(() => load())
onBeforeUnmount(
  desk.onInbox(({ live, first }) => {
    state.live = live
    if (first) void load(page.value, first)
  }),
)
onBeforeUnmount(desk.onApplicationsChanged(() => void requests.value?.load()))
onBeforeUnmount(
  desk.onSearch(async (email) => {
    active.value = 'application'
    visited.value = true
    await nextTick()
    requests.value?.history(email)
  }),
)
</script>
<template>
  <div class="flex h-dvh bg-[#f7f8f7]">
    <aside class="flex w-[210px] shrink-0 flex-col border-r bg-white px-4 py-6">
      <h1 class="mb-9 flex items-center gap-1.5 px-3 text-[26px] font-black tracking-tighter">
        <PawPrint class="size-7 -rotate-12 fill-current text-primary" />
        포근
        <span class="mt-1 text-sm font-semibold tracking-tight text-muted-foreground">관리자</span>
      </h1>
      <nav aria-label="관리자 메뉴" class="grid gap-2">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          class="flex items-center gap-3 rounded-xl px-4 py-3.5 font-semibold"
          :class="
            active === tab.id
              ? 'bg-secondary text-secondary-foreground'
              : 'text-muted-foreground hover:bg-muted'
          "
          :aria-current="active === tab.id ? 'page' : undefined"
          @click="select(tab.id)"
        >
          <component :is="tab.icon" class="size-5" />
          {{ tab.title }}
        </button>
      </nav>
      <div class="mt-auto px-2 text-sm">
        <p role="status" class="mb-4 flex items-center gap-2 text-xs text-muted-foreground">
          <span
            class="size-2 rounded-full"
            :class="state.live ? 'bg-emerald-500' : 'bg-amber-500'"
          />
          {{ state.live ? '실시간 연결됨' : '실시간 연결 확인 중' }}
        </p>
        <div class="flex items-center gap-2 border-t pt-4">
          <UserRound class="size-5 shrink-0 text-muted-foreground" />
          <span class="truncate font-semibold" :title="state.user?.email">
            {{ state.user?.displayName || state.user?.email }}
          </span>
          <button
            class="ml-auto rounded-lg p-2 text-muted-foreground hover:bg-muted"
            aria-label="로그아웃"
            title="로그아웃"
            @click="$emit('logout')"
          >
            <LogOut class="size-4" />
          </button>
        </div>
      </div>
    </aside>
    <main class="flex min-w-0 flex-1 flex-col gap-3 p-6">
      <p v-if="openError" class="form-error" role="alert">{{ openError }}</p>
      <section
        v-show="active === 'chat'"
        class="flex min-h-0 flex-1 flex-col rounded-2xl border bg-white"
      >
        <div class="space-y-4 px-6 pt-6 pb-4">
          <div class="flex items-center justify-between">
            <h2 class="text-xl font-bold">
              대화 목록
              <span v-if="rooms" class="ml-1 text-base text-primary">{{ rooms.total }}</span>
            </h2>
            <UiButton
              variant="ghost"
              size="icon"
              aria-label="대화 목록 새로고침"
              :disabled="busy"
              @click="load()"
            >
              <RefreshCw :class="busy ? 'animate-spin' : ''" />
            </UiButton>
          </div>
          <label class="relative block">
            <Search class="absolute top-3 left-3.5 size-4 text-muted-foreground" />
            <UiInput
              v-model="search"
              type="search"
              maxlength="100"
              class="h-10 rounded-xl border-0 bg-muted pl-10 shadow-none"
              placeholder="이름이나 최근 메시지 검색"
              aria-label="대화 검색"
            />
          </label>
        </div>
        <div class="min-h-0 flex-1 divide-y overflow-y-auto px-3 pb-4">
          <p v-if="error" role="alert" class="notice">{{ error }}</p>
          <div
            v-if="!rooms?.items.length && !error"
            class="grid h-full place-content-center justify-items-center gap-4 text-sm text-muted-foreground"
          >
            <ChatCenterAvatar class="size-16" />
            {{
              busy
                ? '대화를 불러오고 있어요.'
                : search
                  ? '검색 결과가 없습니다.'
                  : '아직 접수된 문의가 없습니다.'
            }}
          </div>
          <ChatRoomRow
            v-for="room in rooms?.items"
            :key="room.id"
            :room="room"
            staff
            @click="open('chat', room.id)"
          />
        </div>
        <div
          v-if="rooms && rooms.totalPages > 1"
          class="flex items-center justify-center gap-4 border-t py-3 text-sm"
        >
          <UiButton variant="outline" :disabled="busy || page === 1" @click="load(page - 1)">
            이전
          </UiButton>
          {{ page }} / {{ rooms.totalPages }}
          <UiButton
            variant="outline"
            :disabled="busy || page === rooms.totalPages"
            @click="load(page + 1)"
          >
            다음
          </UiButton>
        </div>
      </section>
      <div
        v-if="visited"
        v-show="active === 'application'"
        class="min-h-0 overflow-y-auto rounded-2xl"
      >
        <RequestInbox ref="requests" staff list-only @open="open('application', $event)" />
      </div>
    </main>
  </div>
</template>
