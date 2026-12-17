<script setup lang="ts">
import { LockKeyhole, PawPrint, PencilLine } from '@lucide/vue'
import { useFormValidation, passwordRule, requiredText } from '~/composables/useFormValidation'
import { feedback } from '~/services/center'

const account = useAccountStore()
const mode = ref<'name' | 'password' | null>(null)
const busy = ref(false)
const saved = ref('')
const container = ref<HTMLElement>()
const nameForm = useFormValidation({ displayName: requiredText('이름을 입력해 주세요.') })
const passwordForm = useFormValidation({
  currentPassword: passwordRule,
  newPassword: passwordRule,
  confirmPassword: (value, form) =>
    value === (form.elements.namedItem('newPassword') as HTMLInputElement).value && value
      ? ''
      : '새 비밀번호가 일치하지 않아요.',
})
const { error: nameError } = nameForm
const { error: passwordError } = passwordForm

async function edit(next: typeof mode.value) {
  if (busy.value) return
  saved.value = ''
  nameForm.reset()
  passwordForm.reset()
  mode.value = next
  await nextTick()
  container.value?.querySelector('input')?.focus()
}
async function rename(event: SubmitEvent) {
  if (busy.value) return
  const values = nameForm.validate(event)
  if (!values) return
  busy.value = true
  try {
    await account.rename(values.displayName.trim())
    mode.value = null
    saved.value = '이름을 변경했습니다.'
  } catch (e) {
    nameError.value = feedback(e)
  } finally {
    busy.value = false
  }
}
async function change(event: SubmitEvent) {
  if (busy.value) return
  const values = passwordForm.validate(event)
  if (!values) return
  busy.value = true
  try {
    await account.changePassword(values.currentPassword, values.newPassword)
  } catch (e) {
    if ((e as { status?: number }).status === 401)
      passwordForm.errors.currentPassword = '현재 비밀번호를 확인해 주세요.'
    else passwordError.value = feedback(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section
    v-if="account.member"
    ref="container"
    aria-label="내 정보"
    class="rounded-3xl bg-[#fff6e9] p-6 sm:p-9"
  >
    <div class="flex flex-wrap items-center justify-between gap-5">
      <div class="flex min-w-0 items-center gap-4">
        <div class="grid size-14 shrink-0 place-items-center rounded-full bg-white sm:size-18">
          <PawPrint class="size-7 -rotate-12 fill-current text-primary sm:size-9" />
        </div>
        <div class="min-w-0">
          <p class="text-sm font-semibold text-secondary-foreground">
            {{ ROLE_LABELS[account.member.role] }}
          </p>
          <h2 class="text-xl font-bold tracking-tight sm:text-2xl">
            {{ account.member.displayName || account.member.email.split('@')[0] }}님
          </h2>
          <p class="break-all text-sm text-muted-foreground sm:text-base">
            {{ account.member.email }}
          </p>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <UiButton
          variant="outline"
          class="h-10 rounded-full"
          :aria-expanded="mode === 'name'"
          :disabled="busy"
          @click="edit(mode === 'name' ? null : 'name')"
        >
          <PencilLine />
          이름 수정
        </UiButton>
        <UiButton
          variant="outline"
          class="h-10 rounded-full"
          :aria-expanded="mode === 'password'"
          :disabled="busy"
          @click="edit(mode === 'password' ? null : 'password')"
        >
          <LockKeyhole />
          비밀번호 변경
        </UiButton>
      </div>
    </div>
    <p v-if="saved" role="status" class="mt-4 text-sm font-medium">{{ saved }}</p>
    <div v-if="mode" class="mt-6 border-t border-black/10 pt-6">
      <form
        v-if="mode === 'name'"
        novalidate
        class="max-w-md"
        v-on="nameForm.events"
        @submit.prevent="rename"
      >
        <FormField
          name="displayName"
          label="표시 이름"
          placeholder="사용할 이름을 입력해 주세요"
          :default-value="account.member.displayName || ''"
          maxlength="50"
          autocomplete="nickname"
          required
          :readonly="busy"
          :error="nameForm.errors.displayName"
        />
        <p role="alert" class="form-error">{{ nameError }}</p>
        <div class="flex gap-2">
          <UiButton type="submit" :disabled="busy" class="rounded-full">저장하기</UiButton>
          <UiButton type="button" variant="ghost" :disabled="busy" @click="edit(null)">
            취소
          </UiButton>
        </div>
      </form>
      <form v-else novalidate class="max-w-md" v-on="passwordForm.events" @submit.prevent="change">
        <p class="mb-5 text-sm text-muted-foreground">
          비밀번호를 변경하면 모든 기기에서 로그아웃됩니다.
        </p>
        <input type="hidden" autocomplete="username" :value="account.member.email" />
        <FormField
          name="currentPassword"
          label="현재 비밀번호"
          type="password"
          required
          autocomplete="current-password"
          minlength="12"
          maxlength="128"
          :readonly="busy"
          :error="passwordForm.errors.currentPassword"
        />
        <FormField
          name="newPassword"
          label="새 비밀번호"
          type="password"
          hint="12~128자로 입력해 주세요."
          required
          autocomplete="new-password"
          minlength="12"
          maxlength="128"
          :readonly="busy"
          :error="passwordForm.errors.newPassword"
        />
        <FormField
          name="confirmPassword"
          label="새 비밀번호 확인"
          type="password"
          required
          autocomplete="new-password"
          minlength="12"
          maxlength="128"
          :readonly="busy"
          :error="passwordForm.errors.confirmPassword"
        />
        <p role="alert" class="form-error">{{ passwordError }}</p>
        <div class="flex gap-2">
          <UiButton type="submit" :disabled="busy" class="rounded-full">변경 후 로그아웃</UiButton>
          <UiButton type="button" variant="ghost" :disabled="busy" @click="edit(null)">
            취소
          </UiButton>
        </div>
      </form>
    </div>
  </section>
</template>
