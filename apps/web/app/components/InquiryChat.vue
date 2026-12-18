<script setup lang="ts">
import { computed, ref, onMounted, nextTick, watch } from 'vue'
import { useConversation } from '~/composables/useConversation'
import { ACTIVE_CHAT_STATUSES } from '~/utils/applications'
import { center, feedback, useAccountStore } from '~/services/workspace'
import { ArrowUp, ArrowDown, ChevronLeft, LoaderCircle } from '@lucide/vue'
import type { ChatMessage, ChatRoom } from '~/services/center'
import ChatHandler from './ChatHandler.vue'

const SUGGESTED_QUESTIONS = ['성격은 어떤가요?', '언제 만날 수 있나요?']

const props = defineProps<{ room: ChatRoom; staff?: boolean; standalone?: boolean }>()
const emit = defineEmits<{ back: []; started: [message: ChatMessage]; refresh: [] }>()
const draft = defineModel<string>('draft', { default: '' })
const account = useAccountStore()
const {
  older,
  hasOlder,
  loadingOlder,
  greeting,
  messages,
  error,
  sending,
  loading,
  atBottom,
  isOutgoing,
  send,
  sync,
} = useConversation(
  () => props.room,
  draft,
  (m) => emit('started', m),
  () => emit('refresh'),
  props.standalone,
)
const log = ref<HTMLElement>()
const composer = ref<HTMLTextAreaElement>()
const active = computed(() => ACTIVE_CHAT_STATUSES.includes(props.room.status))
const cancelling = ref(false)
const confirming = ref(false)
const cancelError = ref('')
function bottom() {
  if (log.value) log.value.scrollTop = log.value.scrollHeight
  atBottom.value = true
}
function scrolled() {
  const el = log.value
  if (el) atBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < 48
}
watch(
  () => messages.value.length,
  () => {
    if (atBottom.value) bottom()
  },
  { flush: 'post' },
)
function keydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229 || e.shiftKey) return
  e.preventDefault()
  void send()
}
function suggest(text: string) {
  draft.value = (draft.value ? draft.value + ' ' + text : text).slice(0, 2000)
  composer.value?.focus()
}
function retry() {
  error.value = ''
  void sync()
  emit('refresh')
}
onMounted(() => {
  if (window.matchMedia('(pointer:fine)').matches) composer.value?.focus({ preventScroll: true })
})
async function previous() {
  const el = log.value
  if (!el) return
  const height = el.scrollHeight
  const position = el.scrollTop
  atBottom.value = false
  await older()
  await nextTick()
  el.scrollTop = position + el.scrollHeight - height
  scrolled()
}
async function cancel() {
  if (cancelling.value) return
  cancelling.value = true
  cancelError.value = ''
  try {
    if (props.staff) await center.closeChat(account.token, props.room.id)
    else await center.cancel(account.token, props.room.id)
    draft.value = ''
    confirming.value = false
    emit('refresh')
  } catch (e) {
    cancelError.value = feedback(e)
  } finally {
    cancelling.value = false
  }
}
</script>
<template>
  <div class="relative flex min-h-0 min-w-0 flex-col bg-[#f8f6f2]">
    <div class="flex items-center gap-3 border-b bg-white px-3 py-4 sm:px-6">
      <button
        v-if="!standalone"
        class="shrink-0 rounded-full p-1 hover:bg-muted md:hidden"
        aria-label="채팅 목록"
        @click="emit('back')"
      >
        <ChevronLeft class="size-5" />
      </button>
      <ChatAvatar v-if="staff" :id="room.animalId" class="size-11" />
      <ChatCenterAvatar v-else class="size-11" />
      <div class="min-w-0 flex-1">
        <h2 class="truncate text-base font-bold sm:text-lg">
          {{ staff ? room.animalName + ' · 1:1 문의' : room.contact }}
        </h2>
        <p class="truncate text-sm text-muted-foreground">
          {{ staff ? room.contact : '상담 동물 · ' + room.animalName }}
        </p>
        <ChatHandler v-if="staff && room.handler" :handler="room.handler" />
      </div>
      <button
        v-if="
          room.id &&
          room.canManage !== false &&
          (staff ? room.status === 'ANSWERED' : room.status === 'PENDING')
        "
        class="text-xs text-muted-foreground hover:underline"
        @click="confirming = true"
      >
        {{ staff ? '상담 종료' : '문의 취소' }}
      </button>
    </div>
    <div
      ref="log"
      role="log"
      aria-label="대화 내용"
      data-lenis-prevent
      class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6"
      @scroll.passive="scrolled"
    >
      <p v-if="loading && !greeting" class="py-6 text-center text-sm text-muted-foreground">
        대화를 불러오고 있어요.
      </p>
      <button
        v-if="hasOlder"
        class="mx-auto mb-4 block rounded-full border bg-white px-4 py-2 text-sm"
        :disabled="loadingOlder"
        @click="previous"
      >
        {{ loadingOlder ? '불러오는 중…' : '이전 메시지 보기' }}
      </button>
      <ChatMessages
        :messages="messages"
        :is-outgoing="isOutgoing"
        :contact="room.contact"
        :read-through="room.readThrough"
        :staff="staff"
      >
        <ChatGreetingBubble
          v-if="greeting && !hasOlder"
          :message="greeting.message"
          :staff="staff"
        />
        <div v-if="!room.id" class="mt-3 flex flex-wrap gap-2 pl-11">
          <button
            v-for="text in SUGGESTED_QUESTIONS"
            :key="text"
            class="rounded-full border bg-white px-3 py-2 text-sm font-medium hover:border-primary"
            @click="suggest(text)"
          >
            {{ text }}
          </button>
        </div>
      </ChatMessages>
    </div>
    <div class="relative border-t bg-white p-3 sm:p-4">
      <button
        v-if="!atBottom"
        class="absolute right-4 -top-12 rounded-full border bg-white p-2 shadow-sm"
        aria-label="최신 메시지로 이동"
        @click="bottom"
      >
        <ArrowDown class="size-4" />
      </button>
      <p v-if="error" role="alert" class="mb-2 text-sm text-destructive">
        {{ error }}
        <button v-if="room.id" class="underline" @click="retry">다시 불러오기</button>
      </p>
      <p
        v-if="active && room.canManage === false"
        class="py-2 text-center text-sm text-muted-foreground"
      >
        읽기 전용 ·
        {{ room.handler ? '담당 관리자만 답변할 수 있습니다.' : '본인이 신청한 문의입니다.' }}
      </p>
      <form
        v-else-if="active"
        class="flex items-end gap-2 rounded-2xl border bg-white p-1.5 focus-within:border-primary/70"
        @submit.prevent="send"
      >
        <textarea
          ref="composer"
          v-model="draft"
          class="max-h-32 min-h-10 min-w-0 flex-1 field-sizing-content resize-none px-2 py-2 outline-none"
          rows="1"
          aria-label="새 메시지"
          placeholder="메시지를 입력하세요"
          maxlength="2000"
          enterkeyhint="send"
          :readonly="sending"
          @keydown.enter="keydown"
        />
        <UiButton
          size="icon"
          type="submit"
          aria-label="전송"
          :disabled="!draft.trim() || sending"
          class="size-10 shrink-0 rounded-full disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
        >
          <LoaderCircle v-if="sending" class="animate-spin" />
          <ArrowUp v-else class="size-5" />
        </UiButton>
      </form>
      <p v-else class="py-2 text-center text-sm text-muted-foreground">
        종료된 문의입니다.
        <NuxtLink
          v-if="!staff"
          :to="{ path: '/chat', query: { animal: room.animalId } }"
          class="font-semibold underline"
        >
          다시 문의하기
        </NuxtLink>
      </p>
    </div>
    <UiDialog v-model:open="confirming">
      <UiDialogContent class="rounded-3xl sm:max-w-sm">
        <UiDialogHeader>
          <UiDialogTitle>{{ staff ? '상담을 종료할까요?' : '문의를 취소할까요?' }}</UiDialogTitle>
          <UiDialogDescription>
            {{ room.animalName }}에 대한 대화가 종료돼요. 기존 메시지는 계속 확인할 수 있어요.
          </UiDialogDescription>
        </UiDialogHeader>
        <p v-if="cancelError" class="text-sm text-destructive" role="alert">{{ cancelError }}</p>
        <div class="flex justify-end gap-2">
          <UiButton variant="outline" :disabled="cancelling" @click="confirming = false">
            돌아가기
          </UiButton>
          <UiButton variant="destructive" :disabled="cancelling" @click="cancel">
            {{ staff ? '상담 종료' : '문의 취소' }}
          </UiButton>
        </div>
      </UiDialogContent>
    </UiDialog>
  </div>
</template>
