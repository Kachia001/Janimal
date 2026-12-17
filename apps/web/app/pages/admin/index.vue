<script setup lang="ts">
import {
  ArrowUpRight,
  ChevronRight,
  MessagesSquare,
  ClipboardList,
  UsersRound,
  PawPrint,
  RefreshCw,
  Plus,
} from '@lucide/vue'
import {
  center,
  feedback,
  type Dashboard,
  type ChatRoom,
  type Application,
  type RequestType,
} from '~/services/center'
import { chatPreviewTime } from '~/utils/chatTime'

const account = useAccountStore()
const summary = ref<Dashboard>()
const rooms = ref<ChatRoom[]>([])
const applications = ref<Application[]>([])
const loading = ref(false)
const error = ref('')
const today = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'full' }).format(new Date())
function pending(type: RequestType) {
  return (
    summary.value?.requests.byStatus.find((row) => row.type === type && row.status === 'PENDING')
      ?.count ?? 0
  )
}
const stats = computed(() => [
  {
    title: '답변 대기',
    value: pending('INQUIRY'),
    unit: '건',
    icon: MessagesSquare,
    to: '/admin/chat',
    color: 'bg-secondary text-secondary-foreground',
  },
  {
    title: '입양 심사 대기',
    value: pending('ADOPTION'),
    unit: '건',
    icon: ClipboardList,
    to: '/admin/applications',
    color: 'bg-[#ebf1ff] text-[#4165b2]',
  },
  {
    title: '입양 가능 동물',
    value: summary.value?.animals.available,
    unit: '마리',
    icon: PawPrint,
    to: '/animals',
    color: 'bg-[#e6f5ec] text-[#287755]',
  },
  {
    title: '전체 이용자',
    value: summary.value?.members.total,
    unit: '명',
    icon: UsersRound,
    to: '/admin/users',
    color: 'bg-[#f2edfe] text-[#7954b1]',
  },
])
async function load() {
  loading.value = true
  error.value = ''
  try {
    const [data, chat, requests] = await Promise.all([
      center.dashboard(account.token),
      center.chats(account.token, true, 1, 5),
      center.applications(account.token, true, 1),
    ])
    summary.value = data
    rooms.value = chat.items
    applications.value = requests.items.slice(0, 5)
  } catch (e) {
    error.value = feedback(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>
<template>
  <div class="grid min-w-0 gap-5 sm:gap-6">
    <div class="flex flex-wrap items-center gap-2">
      <p class="mr-auto text-sm font-medium text-muted-foreground sm:text-base">{{ today }}</p>
      <UiButton
        variant="outline"
        size="icon"
        class="size-10 rounded-xl"
        aria-label="현황 새로고침"
        :disabled="loading"
        @click="load"
      >
        <RefreshCw :class="{ 'animate-spin': loading }" />
      </UiButton>
      <UiButton as-child class="h-10 rounded-xl font-semibold">
        <NuxtLink to="/admin/animals">
          <Plus />
          동물 관리
        </NuxtLink>
      </UiButton>
    </div>
    <p v-if="error" role="alert" class="text-destructive">{{ error }}</p>
    <div class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
      <NuxtLink
        v-for="stat in stats"
        :key="stat.to"
        :to="stat.to"
        class="group relative grid content-between gap-4 rounded-2xl border bg-white p-4 hover:border-primary/50 sm:p-5 xl:p-6"
      >
        <ArrowUpRight
          class="absolute top-4 right-4 size-4 text-[#aaa9a3] group-hover:text-primary sm:top-5 sm:right-5"
        />
        <span :class="stat.color" class="grid size-10 place-items-center rounded-xl">
          <component :is="stat.icon" class="size-5" />
        </span>
        <div>
          <p class="text-sm font-medium text-muted-foreground">{{ stat.title }}</p>
          <strong class="mt-1 block text-3xl font-bold tabular-nums">
            {{ summary ? stat.value?.toLocaleString() : '–' }}
            <span class="ml-1 text-sm font-medium">{{ stat.unit }}</span>
          </strong>
        </div>
      </NuxtLink>
    </div>
    <div v-if="summary" class="grid min-w-0 gap-5 md:grid-cols-2">
      <section class="min-w-0 rounded-2xl border bg-white">
        <div class="flex items-center justify-between border-b p-5 xl:px-6">
          <h2 class="text-lg font-bold">최근 상담 채팅</h2>
          <NuxtLink
            to="/admin/chat"
            class="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
          >
            전체 보기
            <ChevronRight class="size-4" />
          </NuxtLink>
        </div>
        <NuxtLink
          v-for="room in rooms"
          :key="room.id"
          :to="{ path: '/admin/chat', query: { room: room.id } }"
          class="flex items-center gap-3 border-b p-5 last:rounded-b-2xl last:border-0 hover:bg-muted xl:px-6"
        >
          <ChatAvatar :id="room.animalId" class="size-11" />
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold">{{ room.animalName }} · {{ room.contact }}</p>
            <p class="mt-1 truncate text-sm text-muted-foreground">{{ room.lastMessage }}</p>
          </div>
          <div class="grid shrink-0 justify-items-end gap-1 text-xs text-muted-foreground">
            <time>{{ chatPreviewTime(room.updatedAt) }}</time>
            <span v-if="room.unread" class="rounded-full bg-primary px-1.5 leading-5 text-white">
              {{ room.unread }}
            </span>
          </div>
        </NuxtLink>
        <div
          v-if="!rooms.length"
          class="grid justify-items-center gap-3 py-16 text-sm text-muted-foreground"
        >
          <MessagesSquare class="size-8 text-input" />
          아직 접수된 문의가 없습니다.
        </div>
      </section>
      <section class="min-w-0 rounded-2xl border bg-white">
        <div class="flex items-center justify-between border-b p-5 xl:px-6">
          <h2 class="text-lg font-bold">최근 입양 신청</h2>
          <NuxtLink
            to="/admin/applications"
            class="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
          >
            전체 보기
            <ChevronRight class="size-4" />
          </NuxtLink>
        </div>
        <NuxtLink
          v-for="item in applications"
          :key="item.id"
          :to="{ path: '/admin/applications', query: { request: item.id } }"
          class="flex items-center gap-3 border-b p-5 last:rounded-b-2xl last:border-0 hover:bg-muted xl:px-6"
        >
          <ChatAvatar :id="item.animalId" class="size-11" />
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold">{{ item.animalName }}</p>
            <p class="mt-1 truncate text-sm text-muted-foreground">{{ item.applicantEmail }}</p>
          </div>
          <span
            class="shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold"
            :class="
              item.status === 'PENDING'
                ? 'bg-secondary text-secondary-foreground'
                : 'bg-muted text-muted-foreground'
            "
          >
            {{ APPLICATION_LABELS[item.status] }}
          </span>
        </NuxtLink>
        <div
          v-if="!applications.length"
          class="grid justify-items-center gap-3 py-16 text-sm text-muted-foreground"
        >
          <ClipboardList class="size-8 text-input" />
          아직 접수된 입양 신청이 없습니다.
        </div>
      </section>
    </div>
  </div>
</template>
