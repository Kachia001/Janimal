<script setup lang="ts">
import { requiredText, useFormValidation } from '~/composables/useFormValidation'
import { center, feedback } from '~/services/center'
const site = useSiteStore()
const account = useAccountStore()
defineProps<{ action: string }>()
const checking = ref(true)
const duplicate = ref(false)
const checkError = ref('')
async function checkPending() {
  if (!site.selected) return
  checking.value = true
  checkError.value = ''
  try {
    const page = await center.pendingAdoption(account.token, site.selected.id)
    duplicate.value = page.total > 0
  } catch (e) {
    checkError.value = feedback(e)
  } finally {
    checking.value = false
  }
}
onMounted(checkPending)
const { errors, events, validate, error } = useFormValidation({
  household: requiredText('함께 생활할 가족과 주거 환경을 적어 주세요.'),
  care: requiredText('평소 돌봄 계획을 적어 주세요.'),
  message: requiredText('내용을 입력해 주세요.'),
})
async function submit(event: SubmitEvent) {
  const pet = site.selected
  if (site.busy || !pet || pet.example || site.intent !== 'ADOPTION') return
  const values = validate(event)
  if (!values) return
  site.busy = true
  try {
    const messageLines = [
      '[가족 및 주거 환경]',
      values.household.trim(),
      '',
      '[돌봄 계획]',
      values.care.trim(),
      '',
      '[입양 동기]',
      values.message.trim(),
    ]
    const message = messageLines.join('\n')
    await center.submit(account.token, pet.id, site.intent, message)
    if (site.panel === 'apply' && site.selected?.id === pet.id) site.panel = 'success'
  } catch (e) {
    if ((e as { data?: { code?: string } }).data?.code === 'DUPLICATE_ADOPTION')
      duplicate.value = true
    else error.value = feedback(e)
  } finally {
    site.busy = false
  }
}
</script>
<template>
  <p v-if="checking" role="status">신청 내역을 확인하고 있어요.</p>
  <template v-else-if="checkError">
    <p role="alert">{{ checkError }}</p>
    <UiButton @click="checkPending">다시 시도</UiButton>
  </template>
  <template v-else-if="duplicate">
    <p role="status">이미 입양 신청을 접수한 동물입니다.</p>
    <UiButton as-child class="action">
      <NuxtLink to="/desktop" @click="site.close">나의 신청 보기</NuxtLink>
    </UiButton>
  </template>
  <form v-else novalidate class="grid" v-on="events" @submit.prevent="submit">
    <FormField
      name="household"
      type="textarea"
      label="가족 및 주거 환경"
      :error="errors.household"
      maxlength="450"
      rows="2"
      required
      placeholder="함께 사는 가족, 생활 공간과 가족의 동의 여부"
      :readonly="site.busy"
    />
    <FormField
      name="care"
      type="textarea"
      label="돌봄 계획"
      :error="errors.care"
      maxlength="650"
      rows="3"
      required
      placeholder="하루 중 혼자 있는 시간, 산책과 건강 관리 계획"
      :readonly="site.busy"
    />
    <FormField
      name="message"
      type="textarea"
      label="입양 동기"
      :error="errors.message"
      hint="주소와 전화번호 등 개인정보는 적지 마세요."
      rows="3"
      required
      maxlength="800"
      :readonly="site.busy"
      placeholder="입양을 결심한 이유를 적어 주세요."
    />
    <p role="alert" class="form-error">{{ error }}</p>
    <UiButton type="submit" class="action" :disabled="site.busy">
      {{ site.busy ? '보내는 중…' : action + ' 보내기' }}
    </UiButton>
  </form>
</template>
