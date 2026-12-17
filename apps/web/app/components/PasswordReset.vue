<script setup lang="ts">
import { center, feedback } from '~/services/center'
const site = useSiteStore()
const email = ref('')
const step = ref<'email' | 'code' | 'done'>('email')
const error = ref('')
async function submit(event: SubmitEvent) {
  if (site.busy) return
  error.value = ''
  const data = new FormData(event.currentTarget as HTMLFormElement)
  site.busy = true
  try {
    if (step.value === 'email') {
      await center.forgot(email.value.trim())
      step.value = 'code'
    } else {
      const password = String(data.get('password'))
      if (password !== data.get('confirm')) {
        error.value = '새 비밀번호가 일치하지 않습니다.'
        return
      }
      await center.reset(String(data.get('code')).trim(), password)
      step.value = 'done'
    }
  } catch (e) {
    const status = (e as { status?: number }).status
    error.value =
      status === 503
        ? '메일 서비스를 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.'
        : status === 400
          ? '입력값과 코드 유효 시간을 확인해 주세요.'
          : feedback(e)
  } finally {
    site.busy = false
  }
}
</script>
<template>
  <form class="grid gap-3" @submit.prevent="submit">
    <label v-if="step === 'email'" class="field">
      이메일
      <UiInput
        v-model="email"
        type="email"
        required
        maxlength="254"
        autocomplete="email"
        :readonly="site.busy"
      />
    </label>
    <template v-else-if="step === 'code'">
      <p class="notice">가입한 주소라면 메일이 발송됩니다. 15분 안에 코드를 입력하세요.</p>
      <FormField name="code" label="인증 코드" autocomplete="one-time-code" required />
      <FormField
        name="password"
        label="새 비밀번호"
        type="password"
        required
        minlength="12"
        maxlength="128"
        autocomplete="new-password"
        hint="12~128자로 입력하세요."
      />
      <FormField
        name="confirm"
        label="새 비밀번호 확인"
        type="password"
        required
        minlength="12"
        maxlength="128"
        autocomplete="new-password"
      />
      <button
        type="button"
        class="text-sm underline"
        :disabled="site.busy"
        @click="
          () => {
            step = 'email'
            error = ''
          }
        "
      >
        코드 다시 요청하기
      </button>
    </template>
    <p v-else role="status">비밀번호가 재설정되었습니다. 새 비밀번호로 로그인하세요.</p>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <UiButton v-if="step !== 'done'" class="action" :disabled="site.busy">
      {{ step === 'email' ? '인증 코드 받기' : '비밀번호 재설정' }}
    </UiButton>
    <UiButton
      type="button"
      variant="outline"
      class="action"
      :disabled="site.busy"
      @click="site.panel = 'login'"
    >
      로그인으로 돌아가기
    </UiButton>
  </form>
</template>
