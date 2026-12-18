<script setup lang="ts">
defineProps<{ staff?: boolean; chat?: boolean; message?: string }>()
const account = useAccountStore()
const site = useSiteStore()
</script>
<template>
  <div v-if="!account.ready" class="notice">로그인 상태를 확인하고 있어요.</div>
  <div
    v-else-if="!account.member"
    class="grid justify-items-center gap-5 rounded-2xl bg-muted px-5 py-16"
  >
    <p v-if="staff">관리자 계정으로 로그인해 주세요.</p>
    <p v-else-if="chat">로그인하면 센터와 1:1로 대화할 수 있어요.</p>
    <p v-else>{{ message ?? '로그인하면 신청 내역과 담당자 답변을 확인할 수 있어요.' }}</p>
    <UiButton class="action" @click="site.panel = 'login'">로그인</UiButton>
  </div>
  <p v-else-if="staff && !account.staff" class="notice">관리자 권한이 필요합니다.</p>
  <slot v-else />
</template>
