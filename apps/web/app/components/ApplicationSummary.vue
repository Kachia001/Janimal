<script setup lang="ts">
import { progressLabel } from '~/utils/applications'
import type { Application } from '~/services/center'
defineProps<{ item: Application; staff?: boolean }>()
</script>
<template>
  <span
    class="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 sm:gap-x-3 sm:gap-y-0"
  >
    <strong class="text-base sm:text-lg">{{ item.animalName }} · 입양 신청</strong>
    <span class="col-span-full text-sm text-muted-foreground sm:col-span-1">
      {{ item.createdAt.slice(0, 10) }}
      <span v-if="staff" class="block sm:inline">{{ item.applicantEmail }}</span>
    </span>
    <span
      class="col-start-2 row-start-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground sm:row-end-3 sm:px-3 sm:text-sm"
    >
      {{ progressLabel(item) }}
    </span>
  </span>
</template>
