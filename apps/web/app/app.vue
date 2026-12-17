<script setup lang="ts">
const site = useSiteStore()
const account = useAccountStore()
onMounted(() => {
  site.restore()
  account.restore()
})
</script>
<template>
  <NuxtLayout>
    <div
      v-if="account.sessionMessage || site.favoriteError"
      class="notice flex items-center justify-center gap-4"
      role="status"
    >
      {{ account.sessionMessage || site.favoriteError }}
      <button
        class="underline"
        @click="
          () => {
            account.sessionMessage = ''
            site.favoriteError = ''
          }
        "
      >
        닫기
      </button>
    </div>
    <NuxtPage />
  </NuxtLayout>
  <SiteDialogs />
</template>
