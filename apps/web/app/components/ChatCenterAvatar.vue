<script setup lang="ts">
import { MessageCircle, PawPrint } from '@lucide/vue'
</script>

<template>
  <span
    aria-hidden="true"
    class="relative grid shrink-0 place-items-center rounded-full bg-secondary text-primary"
  >
    <MessageCircle class="size-[72%] fill-current" :stroke-width="1.5" />
    <PawPrint class="absolute size-[38%] -rotate-12 fill-white text-white" />
  </span>
</template>
