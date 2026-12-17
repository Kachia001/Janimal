<script setup lang="ts">
useSeoMeta({ title: '나의 신청 | 포근 동물보호센터', robots: 'noindex' })
</script>
<template>
  <MemberPage>
    <div class="wrap grid max-w-4xl gap-8 py-14">
      <h1 class="section-title">나의 신청</h1>
      <AccountGate><RequestInbox /></AccountGate>
    </div>
  </MemberPage>
</template>
