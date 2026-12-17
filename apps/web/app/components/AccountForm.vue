<script setup lang="ts">
import { ref } from 'vue'
import { center, feedback } from '~/services/center'
import { useFormValidation, emailRule, passwordRule } from '~/composables/useFormValidation'
const { demoUserEmail } = useRuntimeConfig().public
const demoEmail = typeof demoUserEmail === 'string' ? demoUserEmail.trim().toLowerCase() : ''
const account = useAccountStore()
const site = useSiteStore()
const signup = computed(() => site.panel === 'signup')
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
      await center.signup({ email, password })
      created = true
    }
    await account.login(email, password)
    if (site.panel !== 'login' && site.panel !== 'signup') return
    await site.continueIntent()
  } catch (e) {
    const status = (e as { status?: number }).status
    if (created) {
      site.panel = 'login'
      error.value = '가입되었습니다. 다시 로그인해 주세요.'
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
  reset()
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
      :readonly="site.busy"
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
