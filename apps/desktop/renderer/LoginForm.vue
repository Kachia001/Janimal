<script setup lang="ts">
import { computed, ref, onMounted, watch } from 'vue'
import { PawPrint, Eye, EyeOff } from '@lucide/vue'
import { run, state, feedback } from './workspace'

const error = defineModel<string>('error', { required: true })
const email = ref('')
const remembered = ref<{ email: string; hasPassword: boolean } | null>(null)
const rememberEmail = ref(false)
const rememberPassword = ref(false)
const remember = ref(false)
const visible = ref(false)
const capsLock = ref(false)
const busy = ref(false)
const loading = ref(true)
const hasInput = ref(false)
const useSaved = computed(
  () =>
    rememberPassword.value &&
    remembered.value?.hasPassword &&
    remembered.value.email === email.value.trim() &&
    !hasInput.value,
)

onMounted(async () => {
  try {
    const hint = await run('loginHint')
    remembered.value = hint
    email.value = hint?.email ?? ''
    rememberEmail.value = !!hint
    rememberPassword.value = !!hint?.hasPassword
  } catch {
    error.value = '기억한 로그인 정보를 불러올 수 없습니다. 직접 입력해 주세요.'
  } finally {
    loading.value = false
  }
})

watch(email, (next, previous) => {
  if (!remembered.value) return
  if (previous.trim() === remembered.value.email || next.trim() === remembered.value.email) {
    rememberPassword.value = next.trim() === remembered.value.email && remembered.value.hasPassword
  }
})

async function changeMemory(field: 'email' | 'password', event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  const keepEmail = field === 'email' ? checked : checked || rememberEmail.value
  const keepPassword = field === 'password' ? checked : checked && rememberPassword.value
  const saved = remembered.value
  rememberEmail.value = keepEmail
  rememberPassword.value = keepPassword
  if (checked || !saved) return
  busy.value = true
  try {
    await run('forgetLogin', keepEmail)
    remembered.value = keepEmail ? { email: saved.email, hasPassword: false } : null
    if (!keepEmail && email.value === saved.email) email.value = ''
  } catch {
    rememberEmail.value = true
    rememberPassword.value = saved.hasPassword
    error.value = '저장된 정보를 삭제하지 못했습니다. 다시 시도해 주세요.'
  } finally {
    busy.value = false
  }
}

function checkPassword(event: Event) {
  hasInput.value = !!(event.target as HTMLInputElement).value
  if (!hasInput.value) visible.value = false
}

function checkCapsLock(event: KeyboardEvent) {
  capsLock.value = event.getModifierState('CapsLock')
}
async function login(event: SubmitEvent) {
  if (busy.value) return
  const form = new FormData(event.currentTarget as HTMLFormElement)
  const password = String(form.get('password') ?? '')
  visible.value = false
  capsLock.value = false
  busy.value = true
  error.value = ''
  try {
    state.user = await run(
      'login',
      String(form.get('email') ?? '').trim(),
      !password && useSaved.value ? null : password,
      {
        persist: remember.value,
        rememberEmail: rememberEmail.value,
        rememberPassword: rememberPassword.value,
      },
    )
  } catch (e) {
    error.value =
      password !== password.trim()
        ? '비밀번호 앞이나 뒤에 공백이 있습니다. ' + feedback(e)
        : feedback(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <form
    v-if="!loading"
    class="w-full max-w-[398px] space-y-4 rounded-3xl border bg-white p-9 shadow-[0_8px_36px_rgba(48,36,19,0.05)]"
    @submit.prevent="login"
    @input="error = ''"
  >
    <h1 class="mb-6 flex items-center justify-center gap-2 text-3xl font-black tracking-tighter">
      <PawPrint class="size-8 -rotate-12 fill-current text-primary" />
      포근
      <span class="mt-1 text-lg font-bold text-muted-foreground">관리자</span>
    </h1>
    <label class="field">
      이메일
      <UiInput
        v-model="email"
        name="email"
        :readonly="busy"
        type="email"
        required
        autofocus
        autocomplete="username"
        maxlength="254"
        placeholder="이메일을 입력하세요"
      />
    </label>
    <div class="field">
      <label for="password">비밀번호</label>
      <div class="relative">
        <UiInput
          id="password"
          name="password"
          :type="visible ? 'text' : 'password'"
          :required="!useSaved"
          :readonly="busy"
          autocomplete="current-password"
          :placeholder="useSaved ? '••••••••  저장된 비밀번호 사용' : '비밀번호를 입력하세요'"
          class="pr-12!"
          @input="checkPassword"
          @keydown="checkCapsLock"
          @keyup="checkCapsLock"
          @blur="capsLock = false"
        />
        <button
          v-if="!useSaved"
          type="button"
          :disabled="busy"
          :aria-label="visible ? '비밀번호 숨기기' : '비밀번호 보기'"
          class="absolute inset-y-0 right-1 grid w-10 place-items-center rounded-xl text-muted-foreground hover:text-foreground"
          @click="visible = !visible"
        >
          <EyeOff v-if="visible" class="size-5" />
          <Eye v-else class="size-5" />
        </button>
      </div>
      <span v-if="capsLock" role="status" class="text-secondary-foreground">
        Caps Lock이 켜져 있습니다.
      </span>
    </div>
    <div class="space-y-3 text-sm">
      <div class="flex items-center gap-6">
        <label class="flex cursor-pointer items-center gap-2">
          <input
            name="rememberEmail"
            type="checkbox"
            :checked="rememberEmail"
            :disabled="busy"
            class="size-4 accent-primary"
            @change="changeMemory('email', $event)"
          />
          아이디 기억
        </label>
        <label class="flex cursor-pointer items-center gap-2">
          <input
            name="rememberPassword"
            type="checkbox"
            :checked="rememberPassword"
            :disabled="busy"
            class="size-4 accent-primary"
            @change="changeMemory('password', $event)"
          />
          비밀번호 기억
        </label>
      </div>
      <p v-if="rememberPassword" class="text-xs text-muted-foreground">
        로그아웃해도 비밀번호가 기억됩니다. 개인 PC에서만 사용하세요.
      </p>
      <label class="flex cursor-pointer items-center gap-2">
        <input
          v-model="remember"
          name="remember"
          type="checkbox"
          :disabled="busy"
          class="size-4 accent-primary"
        />
        <span class="font-semibold">로그인 유지</span>
        <span class="ml-auto text-xs text-muted-foreground">로그인 후 24시간</span>
      </label>
    </div>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <UiButton type="submit" class="action w-full rounded-xl" :disabled="busy">
      {{ busy ? '처리 중…' : '로그인' }}
    </UiButton>
    <p v-if="state.server" class="text-center text-xs text-muted-foreground">
      연결 서버 · {{ state.server }}
    </p>
  </form>
</template>
