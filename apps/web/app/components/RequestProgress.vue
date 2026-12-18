<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { center, feedback, useAccountStore } from '~/services/workspace'
import type { Application, Progress } from '~/services/center'
import { progressLabel } from '~/utils/applications'
const props = defineProps<{ item: Application; staff?: boolean }>()
const account = useAccountStore()
const events = ref<Progress[]>([])
const memo = ref(props.item.memo ?? '')
const error = ref('')
const saved = ref('')
const busy = ref(false)
onMounted(async () => {
  try {
    events.value = await center.history(account.token, props.item.id)
  } catch (e) {
    error.value = feedback(e)
  }
})
async function save() {
  busy.value = true
  saved.value = ''
  try {
    await center.memo(account.token, props.item.id, memo.value.trim())
    saved.value = '메모를 저장했습니다.'
    emit('saved', memo.value.trim())
  } catch (e) {
    saved.value = feedback(e)
  } finally {
    busy.value = false
  }
}
const emit = defineEmits<{ saved: [memo: string] }>()
</script>
<template>
  <div class="grid gap-4 rounded-xl bg-muted p-4">
    <strong>진행 이력</strong>
    <p v-if="error" role="alert">{{ error }}</p>
    <ol class="grid gap-4">
      <li
        v-for="event in events"
        :key="event.id"
        class="grid gap-1 border-l-2 border-primary/60 pl-3 text-sm"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong>
            {{ event.status === 'PENDING' && !event.stage ? '신청 접수' : progressLabel(event) }}
          </strong>
          <time class="text-muted-foreground">
            {{ new Date(event.createdAt).toLocaleString('ko-KR') }}
          </time>
        </div>
        <p v-if="event.visitAt">방문 일시 {{ new Date(event.visitAt).toLocaleString('ko-KR') }}</p>
        <p v-if="event.reply" class="whitespace-pre-wrap">{{ event.reply }}</p>
        <p v-if="staff && event.actorId" class="break-all text-xs text-muted-foreground">
          처리자 {{ event.actorId }}
        </p>
      </li>
    </ol>
    <form v-if="staff" class="grid gap-2" @submit.prevent="save">
      <label class="field">
        관리자 전용 메모
        <UiTextarea v-model="memo" maxlength="2000" :readonly="busy" @input="saved = ''" />
      </label>
      <div class="flex items-center gap-3">
        <UiButton variant="outline" :disabled="busy">메모 저장</UiButton>
        <span role="status" class="text-sm">{{ saved }}</span>
      </div>
    </form>
  </div>
</template>
