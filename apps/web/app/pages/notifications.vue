<script setup lang="ts">
useSeoMeta({ title: '알림함 | 포근 동물보호센터', robots: 'noindex' })
</script>
<template>
  <MemberPage>
    <div class="wrap max-w-3xl py-12">
      <h1 class="section-title mb-7">알림함</h1>
      <AccountGate><NoticeList /></AccountGate>
    </div>
  </MemberPage>
</template>
