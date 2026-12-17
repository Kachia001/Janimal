<script setup lang="ts">
useSmoothScroll()
</script>
<template>
  <div id="top" class="flex min-h-dvh flex-col">
    <SiteHeader />
    <main class="flex-1"><slot /></main>
    <SiteFooter />
  </div>
</template>
