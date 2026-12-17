<script setup lang="ts">
useSeoMeta({ title: '1:1 채팅 | 포근 동물보호센터', robots: 'noindex' })
const account = useAccountStore()
</script>
<template>
  <MemberPage>
    <div class="wrap py-4 sm:py-8">
      <AccountGate chat>
        <ChatWorkspace :key="account.member?.id" />
      </AccountGate>
    </div>
  </MemberPage>
</template>
