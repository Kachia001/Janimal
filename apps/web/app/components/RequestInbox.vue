<script setup lang="ts">
import { RefreshCw, MessageCircle, ChevronRight, Search } from '@lucide/vue'
import { ref, onMounted } from 'vue'
import { center, feedback, useAccountStore, useRequestContext } from '~/services/workspace'
import { APPLICATION_LABELS, ACTIVE_ADOPTION_STATUSES } from '~/utils/applications'
import { useSlideIn } from '~/composables/useSlideIn'
import type { Application, Decision } from '~/services/center'

const DECISION_LABELS = { ...APPLICATION_LABELS, REVIEW: '서류 검토', VISIT: '방문 예약' }
const DECISION_EXPLANATIONS = {
  REVIEW: '신청자에게 서류 검토 시작을 알립니다.',
  VISIT: '신청자와 협의한 방문 일시를 입력하세요. 새 일정이 신청자에게 전달됩니다.',
  APPROVED: '입양을 승인하면 이 동물의 다른 입양 신청이 마감됩니다.',
  REJECTED: '신청자에게 반려 결과가 표시됩니다.',
  COMPLETED: '이 동물의 입양 절차를 완료합니다.',
  CANCELLED: '접수를 취소하면 되돌릴 수 없습니다.',
  ANSWERED: '답변을 전달합니다.',
}

const props = withDefaults(
  defineProps<{ staff?: boolean; listOnly?: boolean; detailId?: string }>(),
  { detailId: '' },
)
const emit = defineEmits<{ open: [id: string]; history: [email: string] }>()
const account = useAccountStore()
const context = useRequestContext()
const filter = ref('')
const q = ref('')
const revision = ref(0)
const initialOpen = [props.detailId || context.initial || ''].filter(Boolean)
const page = ref(1)
const pages = ref(0)
const busy = ref(false)
const error = ref('')
const list = ref<Application[]>([])
const requests = useSlideIn()
type Action = Decision | 'CANCELLED' | 'VISIT' | 'REVIEW'
const decision = ref<{ item: Application; status: Action } | null>(null)
const decisionError = ref('')
const confirming = ref(false)

async function load(target = page.value): Promise<void> {
  busy.value = true
  error.value = ''
  try {
    if (props.detailId) {
      list.value = [await center.request(account.token, props.detailId)]
      revision.value++
      return
    }
    const result = await center.applications(
      account.token,
      !!props.staff,
      target,
      filter.value,
      q.value.trim(),
    )
    if (!result.items.length && target > 1) return await load(target - 1)
    if (
      !props.staff &&
      target === 1 &&
      initialOpen[0] &&
      !result.items.some((item) => item.id === initialOpen[0])
    ) {
      const item = await center.request(account.token, initialOpen[0])
      if (item.type === 'ADOPTION') result.items.unshift(item)
    }
    revision.value++
    list.value = result.items
    pages.value = result.totalPages
    page.value = target
  } catch (e) {
    error.value = feedback(e)
  } finally {
    busy.value = false
  }
}
function confirmDecision(item: Application, status: Action) {
  decisionError.value = ''
  decision.value = { item, status }
  confirming.value = true
}
async function resolve(event: SubmitEvent) {
  if (!decision.value || busy.value) return
  const { item, status } = decision.value
  const form = new FormData(event.currentTarget as HTMLFormElement)
  const reply = String(form.get('reply') || '').trim()
  busy.value = true
  try {
    if (status === 'CANCELLED' && item.status === 'APPROVED' && !reply) {
      decisionError.value = '승인 취소 사유를 입력하세요.'
      return
    }
    if (status === 'VISIT' || status === 'REVIEW') {
      const date = status === 'VISIT' ? new Date(String(form.get('visitAt'))) : undefined
      if (date && !(date.getTime() > Date.now())) {
        decisionError.value = '미래의 방문 시간을 선택하세요.'
        return
      }
      await center.schedule(account.token, item.id, status, date?.toISOString(), reply || undefined)
    } else if (status === 'CANCELLED' && !props.staff)
      await center.cancel(account.token, item.id, reply || undefined)
    else await center.decide(account.token, item.id, status, reply || undefined)
    confirming.value = false
    await load()
    await context.refresh()
  } catch (e) {
    decisionError.value = feedback(e)
  } finally {
    busy.value = false
  }
}
function history(email: string) {
  if (props.detailId) return emit('history', email)
  q.value = email
  filter.value = ''
  void load(1)
}
defineExpose({ load, history })
onMounted(() => load())
</script>
<template>
  <section :class="{ 'rounded-2xl border bg-white p-4 sm:p-6': staff }" class="grid min-w-0 gap-4">
    <NuxtLink
      v-if="!staff"
      to="/chat"
      class="mb-4 flex items-center gap-4 rounded-2xl border p-5 hover:bg-accent"
    >
      <span class="grid size-11 shrink-0 place-items-center rounded-full bg-secondary text-primary">
        <MessageCircle />
      </span>
      <span>
        <strong class="block text-lg">1:1 문의 채팅</strong>
        <span class="text-sm text-muted-foreground">동물별 대화와 센터 답변을 확인하세요.</span>
      </span>
      <ChevronRight class="ml-auto size-5 shrink-0" />
    </NuxtLink>
    <div class="flex items-center justify-between">
      <h2 class="text-xl font-bold">
        {{ detailId ? '입양 신청 상세' : staff ? '전체 입양 신청' : '입양 신청 내역' }}
      </h2>
      <UiButton
        variant="ghost"
        size="icon"
        aria-label="신청 내역 새로고침"
        :disabled="busy"
        @click="load()"
      >
        <RefreshCw :class="busy ? 'animate-spin' : ''" />
      </UiButton>
    </div>
    <form
      v-if="staff && !detailId"
      class="@container flex flex-wrap gap-2"
      role="search"
      @submit.prevent="load(1)"
    >
      <UiInput
        v-model="q"
        type="search"
        placeholder="동물 이름 또는 신청자 이메일"
        maxlength="254"
        class="h-11 rounded-xl @md:h-10 @md:flex-1"
        aria-label="신청 검색"
      />
      <select
        v-model="filter"
        class="h-11 min-w-0 flex-1 rounded-xl border px-3 text-base @md:h-10 @md:flex-none md:text-sm"
        aria-label="심사 상태"
        :disabled="busy"
        @change="load(1)"
      >
        <option value="">전체 상태</option>
        <option value="PENDING">심사 중 전체</option>
        <option value="APPROVED">승인</option>
        <option value="COMPLETED">입양 완료</option>
        <option value="REJECTED">반려</option>
        <option value="CANCELLED">취소</option>
        <option value="CLOSED">마감</option>
      </select>
      <UiButton
        type="submit"
        variant="outline"
        class="h-11 min-w-22 rounded-xl @md:h-10"
        :disabled="busy"
      >
        <Search />
        검색
      </UiButton>
    </form>
    <p v-if="error" class="text-destructive" role="alert">{{ error }}</p>
    <div
      v-if="!list.length && !busy && !error"
      class="grid justify-items-center gap-5 rounded-2xl bg-muted px-6 py-16"
    >
      <p>접수된 입양 신청이 없습니다.</p>
      <UiButton v-if="!staff" as-child class="action">
        <NuxtLink to="/animals">입양 동물 만나기</NuxtLink>
      </UiButton>
    </div>
    <div v-if="listOnly" class="divide-y">
      <button
        v-for="item in list"
        :key="item.id"
        type="button"
        class="flex w-full items-center gap-3 rounded-xl px-4 py-5 text-left hover:bg-muted"
        @click="emit('open', item.id)"
      >
        <ApplicationSummary :item="item" staff />
        <ChevronRight class="size-4 text-muted-foreground" />
      </button>
    </div>
    <UiAccordion
      v-else-if="list.length"
      :key="page"
      :default-value="page === 1 ? initialOpen : []"
      type="multiple"
      class="grid gap-4"
      :disabled="busy"
      unmount-on-hide
    >
      <UiAccordionItem
        v-for="item in list"
        :key="item.id"
        :ref="requests"
        as="article"
        :value="item.id"
        class="rounded-2xl border px-3 last:border-b sm:px-5"
      >
        <div v-if="detailId" class="flex items-center gap-3 py-5">
          <ApplicationSummary :item="item" staff />
        </div>
        <UiAccordionTrigger v-else class="items-center gap-3 py-5 font-normal hover:no-underline">
          <ApplicationSummary :item="item" :staff="staff" />
        </UiAccordionTrigger>
        <UiAccordionContent class="pb-5 text-base">
          <div class="grid gap-4 border-t pt-4" @keydown.up.down.home.end.stop>
            <p class="whitespace-pre-wrap">{{ item.message }}</p>
            <RequestProgress
              :key="revision"
              :item="item"
              :staff="staff"
              @saved="item.memo = $event"
            />
            <UiButton
              v-if="staff"
              variant="ghost"
              class="justify-self-start"
              @click="history(item.applicantEmail)"
            >
              이 신청자의 입양 이력 검색
            </UiButton>
            <template v-if="staff && ACTIVE_ADOPTION_STATUSES.includes(item.status)">
              <div class="flex flex-wrap gap-2">
                <UiButton
                  v-if="item.status === 'APPROVED'"
                  variant="outline"
                  :disabled="busy"
                  @click="confirmDecision(item, 'CANCELLED')"
                >
                  승인 취소
                </UiButton>
                <UiButton
                  v-if="item.status === 'APPROVED'"
                  :disabled="busy"
                  @click="confirmDecision(item, 'COMPLETED')"
                >
                  입양 완료
                </UiButton>
                <template v-else>
                  <UiButton
                    v-if="!item.stage"
                    variant="outline"
                    :disabled="busy"
                    @click="confirmDecision(item, 'REVIEW')"
                  >
                    서류 검토
                  </UiButton>
                  <UiButton
                    variant="outline"
                    :disabled="busy"
                    @click="confirmDecision(item, 'VISIT')"
                  >
                    {{ item.visitAt ? '방문 일정 변경' : '방문 예약' }}
                  </UiButton>
                  <UiButton :disabled="busy" @click="confirmDecision(item, 'APPROVED')">
                    입양 승인
                  </UiButton>
                  <UiButton
                    :disabled="busy"
                    variant="outline"
                    @click="confirmDecision(item, 'REJECTED')"
                  >
                    반려
                  </UiButton>
                </template>
              </div>
            </template>
            <button
              v-if="!staff && ACTIVE_ADOPTION_STATUSES.includes(item.status)"
              class="justify-self-end text-sm text-muted-foreground underline"
              :disabled="busy"
              @click="confirmDecision(item, 'CANCELLED')"
            >
              {{ item.status === 'APPROVED' ? '입양 포기' : '접수 취소' }}
            </button>
          </div>
        </UiAccordionContent>
      </UiAccordionItem>
    </UiAccordion>
    <div v-if="pages > 1" class="flex items-center justify-center gap-4">
      <UiButton variant="outline" :disabled="busy || page === 1" @click="load(page - 1)">
        이전
      </UiButton>
      {{ page }} / {{ pages }}
      <UiButton variant="outline" :disabled="busy || page === pages" @click="load(page + 1)">
        다음
      </UiButton>
    </div>
    <UiDialog
      :open="confirming"
      @update:open="
        (open) => {
          if (!open && !busy) confirming = false
        }
      "
    >
      <UiDialogContent
        v-if="decision"
        class="max-h-[90dvh] gap-5 overflow-y-auto rounded-3xl border-0 p-6 sm:max-w-[420px] sm:p-8"
        :show-close-button="!busy"
      >
        <UiDialogHeader class="pr-8 text-left">
          <UiDialogTitle class="text-xl font-bold">
            {{ DECISION_LABELS[decision.status] }}
          </UiDialogTitle>
          <UiDialogDescription>
            {{ decision.item.animalName }} ·
            <template v-if="decision.status === 'CANCELLED' && decision.item.status === 'APPROVED'">
              승인을 취소하면 다시 입양 신청을 받습니다. 기존 마감 건은 유지됩니다.
            </template>
            <template v-else>{{ DECISION_EXPLANATIONS[decision.status] }}</template>
          </UiDialogDescription>
        </UiDialogHeader>
        <form @submit.prevent="resolve">
          <label v-if="decision.status === 'VISIT'" class="field mb-4">
            방문 일시 (현재 기기 시간)
            <input name="visitAt" type="datetime-local" required />
          </label>
          <label
            v-if="decision.status !== 'CANCELLED' || decision.item.status === 'APPROVED'"
            class="field"
          >
            <template v-if="decision.status === 'CANCELLED'">취소 사유 (필수)</template>
            <template v-else>신청자에게 보낼 답변 (선택)</template>
            <UiTextarea
              name="reply"
              class="resize-none"
              rows="4"
              maxlength="2000"
              :readonly="busy"
              placeholder="결과와 함께 전달할 내용을 적어 주세요."
            />
          </label>
          <p class="form-error" role="alert">{{ decisionError }}</p>
          <div class="flex justify-end gap-2">
            <UiButton
              type="button"
              class="rounded-full"
              variant="outline"
              :disabled="busy"
              @click="confirming = false"
            >
              돌아가기
            </UiButton>
            <UiButton
              type="submit"
              class="rounded-full"
              :variant="
                decision.status === 'REJECTED' || decision.status === 'CANCELLED'
                  ? 'destructive'
                  : 'default'
              "
              :disabled="busy"
            >
              <template v-if="decision.status === 'CANCELLED'">접수 취소하기</template>
              <template v-else>{{ DECISION_LABELS[decision.status] }}</template>
            </UiButton>
          </div>
        </form>
      </UiDialogContent>
    </UiDialog>
  </section>
</template>
