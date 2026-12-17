<script setup lang="ts">
const account = useAccountStore()
watch(
  () => account.staff,
  (staff) => {
    if (staff) return navigateTo('/admin', { replace: true })
  },
  { immediate: true },
)
</script>
<template>
  <slot v-if="account.showMemberActions" />
</template>
