<script setup lang="ts">
const site = useSiteStore()
onMounted(() => site.loadFavorites())
useSeoMeta({ title: '관심 동물 | 포근 동물보호센터', robots: 'noindex' })
</script>
<template>
  <MemberPage>
    <AnimalGallery favorites />
  </MemberPage>
</template>
