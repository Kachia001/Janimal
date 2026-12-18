<script setup lang="ts">
useSeoMeta({ title: '알림함 | 포근 동물보호센터', robots: 'noindex' })
</script>
<template>
  <MemberPage>
    <div class="wrap max-w-3xl py-12">
      <h1 class="section-title mb-7">알림함</h1>
      <AccountGate message="로그인하면 새로운 알림을 확인할 수 있어요."><NoticeList /></AccountGate>
    </div>
  </MemberPage>
</template>
