<script setup lang="ts">
import { PawPrint } from '@lucide/vue'
import type { ChatMessage } from '~/services/center'
import { chatDay, chatTime } from '~/utils/chatTime'
defineProps<{
  messages: ChatMessage[]
  contact: string
  readThrough: number
  staff?: boolean
  isOutgoing: (senderId: string) => boolean
}>()
</script>
<template>
  <div v-if="messages[0]" class="mb-5 text-center">
    <time class="rounded-full bg-black/5 px-3.5 py-1 text-xs font-medium text-muted-foreground">
      {{ chatDay(messages[0].createdAt) }}
    </time>
  </div>
  <slot />
  <template v-for="(item, index) in messages" :key="item.id">
    <div
      v-if="index > 0 && chatDay(item.createdAt) !== chatDay(messages[index - 1]!.createdAt)"
      class="my-5 text-center first:mt-0"
    >
      <time class="rounded-full bg-black/5 px-3.5 py-1 text-xs font-medium text-muted-foreground">
        {{ chatDay(item.createdAt) }}
      </time>
    </div>
    <div v-if="isOutgoing(item.senderId)" class="mt-3 flex items-end justify-end gap-2">
      <span class="shrink-0 pb-0.5 text-right text-[11px] text-muted-foreground">
        <span
          v-if="!item.readAt && item.id > readThrough"
          class="block font-semibold text-secondary-foreground"
          aria-label="안 읽음"
        >
          1
        </span>
        <time>{{ chatTime(item.createdAt) }}</time>
      </span>
      <p
        class="max-w-[74%] rounded-2xl rounded-tr-sm bg-[#ffdb85] px-4 py-2.5 text-[15px] leading-6 whitespace-pre-wrap"
      >
        {{ item.message }}
      </p>
    </div>
    <div v-else class="mt-4 flex items-start gap-2">
      <span
        v-if="staff"
        class="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-primary"
      >
        <PawPrint class="size-5 -rotate-12 fill-current" />
      </span>
      <ChatCenterAvatar v-else class="size-9" />
      <div class="min-w-0 flex-1">
        <p class="mb-1.5 truncate text-xs font-semibold text-muted-foreground">
          {{ contact }}
        </p>
        <div class="flex items-end gap-2">
          <p
            class="max-w-[74%] rounded-2xl rounded-tl-sm bg-white px-4 py-2.5 text-[15px] leading-6 whitespace-pre-wrap shadow-xs"
          >
            {{ item.message }}
          </p>
          <time class="shrink-0 pb-0.5 text-[11px] text-muted-foreground">
            {{ chatTime(item.createdAt) }}
          </time>
        </div>
      </div>
    </div>
  </template>
</template>
