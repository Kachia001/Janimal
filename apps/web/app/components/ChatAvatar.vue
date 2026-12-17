<script setup lang="ts">
import { PawPrint } from '@lucide/vue'
import { ref } from 'vue'
defineProps<{ id: string }>()
const broken = ref('')
</script>
<template>
  <span
    class="grid shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-primary"
  >
    <img
      v-if="broken !== id"
      :src="'/api/animals/' + id + '/image'"
      loading="lazy"
      class="size-full object-cover"
      alt=""
      @error="broken = id"
    />
    <PawPrint v-else class="size-1/2" />
  </span>
</template>
