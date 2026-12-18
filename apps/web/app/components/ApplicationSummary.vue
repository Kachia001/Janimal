<script setup lang="ts">
import { progressLabel } from '~/utils/applications'
import type { Application } from '~/services/center'
defineProps<{ item: Application; staff?: boolean }>()
</script>
<template>
  <span class="min-w-0 flex-1">
    <strong class="block text-lg">{{ item.animalName }} · 입양 신청</strong>
    <span class="text-sm text-muted-foreground">
      {{ item.createdAt.slice(0, 10) }} {{ staff ? item.applicantEmail : '' }}
    </span>
  </span>
  <span
    class="shrink-0 rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-secondary-foreground"
  >
    {{ progressLabel(item) }}
  </span>
</template>
