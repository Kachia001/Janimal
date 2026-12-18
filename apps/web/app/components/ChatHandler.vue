<script setup lang="ts">
import { UserRoundCheck } from '@lucide/vue'
import type { Member } from '~/services/center'

defineProps<{ handler: Pick<Member, 'displayName' | 'email'> }>()
</script>
<template>
  <span
    class="mt-1.5 flex w-fit max-w-full items-center gap-1 rounded-md bg-secondary px-2 py-1 text-xs font-semibold text-secondary-foreground"
    :title="handler.email"
  >
    <UserRoundCheck class="size-3.5 shrink-0" aria-hidden="true" />
    <span class="shrink-0">담당자</span>
    <span class="truncate">{{ handler.displayName || handler.email }}</span>
  </span>
</template>
