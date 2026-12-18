<script setup lang="ts">
import { ref } from 'vue'
import { center, feedback } from '~/services/center'
import { useFormValidation, emailRule, passwordRule } from '~/composables/useFormValidation'
const { demoUserEmail } = useRuntimeConfig().public
const demoEmail = typeof demoUserEmail === 'string' ? demoUserEmail.trim().toLowerCase() : ''
const account = useAccountStore()
const site = useSiteStore()
const signup = computed(() => site.panel === 'signup')
const verifying = ref(false)
const { errors, error, events, validate, reset } = useFormValidation({
  email: emailRule,
  password: (value, form) => {
    const email = (form.elements.namedItem('email') as HTMLInputElement).value.trim().toLowerCase()
    if (!signup.value && demoEmail && email === demoEmail && Array.from(value).length === 9)
      return ''
    return passwordRule(value, form)
  },
})
const form = ref<HTMLFormElement>()
function resetVerification() {
  verifying.value = false
  reset()
}
async function submit(event: SubmitEvent) {
  if (site.busy) return
  const values = validate(event)
  if (!values) return
  const email = values.email.trim()
  const password = values.password
  site.busy = true
  let created = false
  try {
    if (signup.value) {
      if (!verifying.value && (await center.signupCode(email)).required) {
        verifying.value = true
        await nextTick()
        form.value?.querySelector<HTMLInputElement>('[name=code]')?.focus()
        return
      }
      const code = form.value?.querySelector<HTMLInputElement>('[name=code]')?.value.trim()
      if (verifying.value && !code) {
        error.value = '이메일로 받은 인증 코드를 입력해 주세요.'
        return
      }
      await center.signup({ email, password, code })
      created = true
    }
    await account.login(email, password)
    if (site.panel !== 'login' && site.panel !== 'signup') return
    await site.continueIntent()
  } catch (e) {
    const status = (e as { status?: number }).status
    if (created) {
      resetVerification()
      site.panel = 'login'
      error.value = '가입되었습니다. 다시 로그인해 주세요.'
    } else if (signup.value && status === 429 && !verifying.value) {
      error.value = '인증 코드는 1분 후에 다시 요청해 주세요.'
    } else if (signup.value && status === 503 && !verifying.value) {
      error.value = '인증 메일을 보낼 수 없습니다. 잠시 후 다시 시도해 주세요.'
    } else
      error.value =
        status === 401
          ? '이메일과 비밀번호를 확인해 주세요.'
          : status === 409
            ? '이미 가입한 이메일입니다.'
            : feedback(e)
  } finally {
    site.busy = false
  }
}
function switchMode() {
  resetVerification()
  site.panel = signup.value ? 'login' : 'signup'
  form.value?.querySelector('input')?.focus()
}
</script>
<template>
  <form
    ref="form"
    novalidate
    class="grid [&>.field+.field]:mt-2"
    v-on="events"
    @submit.prevent="submit"
  >
    <FormField
      name="email"
      label="이메일"
      type="email"
      placeholder="email@example.com"
      autocomplete="email"
      required
      maxlength="254"
      :readonly="site.busy || verifying"
      :error="errors.email"
    />
    <FormField
      :key="site.panel ?? 'closed'"
      name="password"
      label="비밀번호"
      type="password"
      required
      :minlength="signup ? 12 : undefined"
      maxlength="128"
      :placeholder="signup ? '12~128자로 입력해 주세요' : '비밀번호를 입력해 주세요'"
      :autocomplete="signup ? 'new-password' : 'current-password'"
      :readonly="site.busy"
      :error="errors.password"
    />
    <template v-if="verifying">
      <FormField
        name="code"
        label="이메일 인증 코드"
        hint="메일로 받은 코드를 15분 안에 입력해 주세요."
        autocomplete="one-time-code"
        required
        :readonly="site.busy"
        @input="error = ''"
      />
      <button
        type="button"
        class="mb-3 justify-self-end text-sm underline"
        :disabled="site.busy"
        @click="resetVerification"
      >
        이메일 변경 또는 코드 다시 요청
      </button>
    </template>
    <button
      v-if="!signup"
      type="button"
      class="mb-3 justify-self-end text-sm underline"
      :disabled="site.busy"
      @click="site.panel = 'recover'"
    >
      비밀번호를 잊으셨나요?
    </button>
    <p role="alert" class="form-error">{{ error }}</p>
    <UiButton type="submit" class="action" :disabled="site.busy">
      <template v-if="site.busy">잠시만 기다려 주세요</template>
      <template v-else-if="verifying">인증하고 가입하기</template>
      <template v-else-if="signup">회원가입</template>
      <template v-else>로그인</template>
    </UiButton>
    <button
      type="button"
      class="mt-5 text-sm text-muted-foreground"
      :disabled="site.busy"
      @click="switchMode"
    >
      {{ signup ? '이미 계정이 있으신가요?' : '아직 계정이 없으신가요?' }}
      <strong class="ml-1 text-foreground underline underline-offset-4">
        {{ signup ? '로그인' : '회원가입' }}
      </strong>
    </button>
  </form>
</template>
