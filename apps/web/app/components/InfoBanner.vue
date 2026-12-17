<script setup lang="ts">
import { PawPrint } from '@lucide/vue'

const props = defineProps<{
  title: string
  description: string
  photo: 'dog' | 'cat' | 'rabbit'
}>()

useSeoMeta({
  title: () => props.title + ' | 포근 동물보호센터',
  description: () => props.description,
})
</script>

<template>
  <header class="banner relative isolate flex items-center overflow-hidden bg-[#fff6e6]">
    <img
      :src="'/images/hero-' + photo + '.webp'"
      alt=""
      fetchpriority="high"
      class="absolute inset-0 -z-20 size-full object-cover object-[60%_45%] sm:object-[center_30%]"
    />
    <div class="wrap">
      <h1
        class="flex items-center gap-2 text-[clamp(26px,4vw,54px)] leading-tight font-[810] tracking-[-.055em] sm:gap-4"
      >
        {{ title }}
        <PawPrint class="size-[.8em] rotate-12 fill-current text-primary" aria-hidden="true" />
      </h1>
      <p
        class="mt-3 max-w-[48%] text-[15px] leading-relaxed font-medium text-[#595448] sm:text-lg lg:text-xl"
      >
        {{ description }}
      </p>
    </div>
  </header>
</template>

<style scoped>
.banner {
  min-height: clamp(214px, 21vw, 335px);
}
.banner::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(90deg, #fff6e6 0%, #fff6e6ed 25%, #fff6e600 62%);
}
@media (max-width: 639px) {
  .banner::before {
    background: linear-gradient(90deg, #fff6e6 0%, #fff6e6eb 37%, transparent 72%);
  }
}
</style>
