<script setup lang="ts">
import { ChevronRight, Heart, LogOut, Settings2 } from '@lucide/vue'
useSeoMeta({ title: '마이페이지 | 포근 동물보호센터', robots: 'noindex' })
const account = useAccountStore()
const leaving = ref(false)
const message = ref('')
async function leave() {
  if (leaving.value) return
  leaving.value = true
  try {
    await account.logout()
    await navigateTo('/', { replace: true })
  } catch {
    message.value =
      '이 탭에서 로그아웃했습니다. 서버에 연결할 수 없어 다른 세션은 유지될 수 있어요.'
  } finally {
    leaving.value = false
  }
}
</script>
<template>
  <div class="wrap grid max-w-5xl gap-7 py-10 sm:gap-9 sm:py-14">
    <div class="flex items-center justify-between">
      <h1 class="section-title">마이페이지</h1>
      <UiButton
        v-if="account.member"
        variant="ghost"
        class="rounded-full text-muted-foreground"
        :disabled="leaving"
        @click="leave"
      >
        <LogOut />
        로그아웃
      </UiButton>
    </div>
    <p v-if="account.passwordChanged" class="notice" role="status">
      비밀번호가 변경되었습니다. 새 비밀번호로 다시 로그인해 주세요.
    </p>
    <p v-else-if="message && !account.member" class="notice" role="status">{{ message }}</p>
    <AccountGate message="로그인하면 계정 정보와 활동 내역을 확인할 수 있어요.">
      <ProfileSettings />
      <WithdrawAccount v-if="account.member?.role !== 'SUPER_ADMIN'" />
      <nav aria-label="내 활동">
        <NuxtLink
          v-if="account.showMemberActions"
          to="/favorites"
          class="flex items-center gap-3 rounded-2xl border px-5 py-4 font-semibold hover:bg-accent"
        >
          <Heart class="size-5 text-primary" />
          관심 동물
          <span class="hidden text-sm font-medium text-muted-foreground sm:inline">
            내 계정에 저장한 동물
          </span>
          <ChevronRight class="ml-auto size-5 shrink-0 text-muted-foreground" />
        </NuxtLink>
        <NuxtLink
          v-else-if="account.staff"
          to="/admin"
          class="flex items-center gap-3 rounded-2xl border px-5 py-4 font-semibold hover:bg-accent"
        >
          <Settings2 class="size-5 text-primary" />
          관리자 화면
          <ChevronRight class="ml-auto size-5 text-muted-foreground" />
        </NuxtLink>
      </nav>
      <RequestInbox v-if="account.showMemberActions" :key="account.member?.id" />
    </AccountGate>
  </div>
</template>
