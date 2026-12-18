<script setup lang="ts">
import { feedback } from '~/services/center'
const account = useAccountStore()
const busy = ref(false)
const error = ref('')
async function withdraw(event: SubmitEvent) {
  if (busy.value) return
  busy.value = true
  try {
    await account.withdraw(
      String(new FormData(event.currentTarget as HTMLFormElement).get('currentPassword')),
    )
  } catch (e) {
    const status = (e as { status?: number }).status
    error.value =
      status === 409
        ? '대기 중인 문의나 신청, 인도 전 승인이 있습니다. 해당 건을 먼저 처리하세요.'
        : status === 401
          ? '현재 비밀번호를 확인하세요.'
          : feedback(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <details class="text-sm text-muted-foreground">
    <summary class="cursor-pointer">회원 탈퇴</summary>
    <form class="mt-4 grid max-w-lg gap-3 rounded-xl border p-5" @submit.prevent="withdraw">
      <p>탈퇴 즉시 이메일, 이름, 비밀번호와 계정에 저장한 관심 목록이 삭제됩니다.</p>
      <p>
        신청·상담 기록과 본문에 작성한 개인정보는 탈퇴 후에도 남으며, 현재 자동 삭제 기한은
        없습니다.
      </p>
      <FormField
        name="currentPassword"
        label="현재 비밀번호"
        required
        type="password"
        autocomplete="current-password"
      />
      <label>
        <input type="checkbox" required />
        탈퇴 후 계정을 복구할 수 없음을 확인했습니다.
      </label>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <UiButton :disabled="busy" variant="destructive">회원 탈퇴 확정</UiButton>
    </form>
  </details>
</template>
