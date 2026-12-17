<script setup lang="ts">
import { center, feedback } from '~/services/center'
const account = useAccountStore()
const saved = ref('')
const draft = ref('')
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const success = ref(false)
const changed = computed(() => draft.value.trim() !== saved.value)
async function load() {
  loading.value = true
  error.value = ''
  try {
    const greeting = await center.greeting(account.token)
    draft.value = saved.value = greeting.message
  } catch (e) {
    error.value = feedback(e)
  } finally {
    loading.value = false
  }
}
function edited() {
  success.value = false
  error.value = ''
}
function reset() {
  draft.value = saved.value
  edited()
}
async function save() {
  const message = draft.value.trim()
  if (!message || !changed.value || saving.value) return
  saving.value = true
  error.value = ''
  success.value = false
  try {
    const updated = await center.saveGreeting(account.token, message)
    draft.value = saved.value = updated.message
    success.value = true
  } catch (e) {
    error.value = feedback(e)
  } finally {
    saving.value = false
  }
}
onMounted(load)
</script>
<template>
  <section class="max-w-5xl rounded-2xl border bg-white p-5 sm:p-8">
    <p v-if="loading" class="notice">인사말을 불러오고 있어요.</p>
    <form v-else-if="saved" class="grid min-w-0 gap-4" @submit.prevent="save">
      <p class="leading-6 text-muted-foreground">
        저장한 인사말은 새 문의를 열 때 첫 말풍선으로 표시됩니다. 기존 대화의 인사말은 유지됩니다.
      </p>
      <div class="grid min-w-0 gap-4 sm:grid-cols-2">
        <div class="grid min-w-0 content-start gap-2">
          <div class="flex items-center justify-between">
            <label for="chat-greeting" class="font-semibold">첫 인사말</label>
            <span class="text-xs text-muted-foreground tabular-nums">{{ draft.length }} / 500</span>
          </div>
          <UiTextarea
            id="chat-greeting"
            v-model="draft"
            required
            maxlength="500"
            rows="6"
            :readonly="saving"
            placeholder="고객에게 보낼 첫 인사말을 작성해 주세요."
            class="rounded-xl p-3 leading-6"
            @input="edited"
          />
        </div>
        <div class="grid min-w-0 grid-rows-[auto_1fr] gap-2">
          <p class="font-semibold">고객 화면 미리보기</p>
          <div class="max-h-64 overflow-y-auto rounded-xl bg-[#f8f6f2] p-4" data-lenis-prevent>
            <ChatGreetingBubble v-if="draft.trim()" :message="draft.trim()" />
            <p v-else class="text-sm text-muted-foreground">인사말을 입력해 주세요.</p>
          </div>
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-end gap-2">
        <p v-if="success" class="mr-auto text-sm font-medium" role="status">
          인사말을 저장했습니다.
        </p>
        <UiButton
          type="button"
          variant="outline"
          :disabled="saving || saved === draft"
          class="rounded-full"
          @click="reset"
        >
          되돌리기
        </UiButton>
        <UiButton
          type="submit"
          :disabled="!changed || !draft.trim() || saving"
          class="rounded-full"
        >
          {{ saving ? '저장 중…' : '인사말 저장' }}
        </UiButton>
      </div>
    </form>
    <p v-if="error" class="mt-2 text-destructive" role="alert">
      {{ error }}
      <button v-if="!saved" class="underline" @click="load">다시 시도</button>
    </p>
  </section>
</template>
