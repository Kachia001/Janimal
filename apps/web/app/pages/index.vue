<script setup lang="ts">
const REDIRECT_HASHES = ['#animals', '#guide', '#faq']

const route = useRoute()

// URL fragments are only available in the browser. Hydrate the home page first.
onMounted(() => {
  watch(
    () => route.hash,
    (hash) => {
      if (REDIRECT_HASHES.includes(hash)) {
        return navigateTo({ path: '/' + hash.slice(1), query: route.query }, { replace: true })
      }
    },
    { immediate: true },
  )
})

useSeoMeta({
  title: '포근 동물보호센터 | 입양으로 만나는 가족',
  description: '가족을 기다리는 보호동물을 만나고, 입양 절차와 상담 방법을 확인해 보세요.',
})
</script>

<template>
  <HomeHero />
  <AnimalGallery preview />
</template>
