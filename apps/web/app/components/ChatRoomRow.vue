<script setup lang="ts">
import type { ChatRoom } from '~/services/center'
import { chatPreviewTime } from '~/utils/chatTime'
import ChatHandler from './ChatHandler.vue'
withDefaults(
  defineProps<{
    room: ChatRoom
    staff?: boolean
    selected?: boolean
    draft?: string | undefined
  }>(),
  { draft: '' },
)
</script>
<template>
  <button
    type="button"
    :aria-current="selected ? 'true' : undefined"
    class="flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-muted aria-current:bg-accent"
  >
    <ChatAvatar v-if="staff" :id="room.animalId" class="size-12" />
    <ChatCenterAvatar v-else class="size-12" />
    <span class="min-w-0 flex-1">
      <span class="flex items-center gap-2">
        <strong class="truncate">
          {{ staff ? room.animalName + ' · ' + room.contact : room.contact }}
        </strong>
        <time class="ml-auto shrink-0 text-xs text-muted-foreground">
          {{ chatPreviewTime(room.updatedAt) }}
        </time>
      </span>
      <span class="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
        <span
          v-if="!staff"
          class="max-w-[48%] shrink-0 truncate rounded-md bg-secondary px-1.5 py-0.5 text-xs font-semibold text-secondary-foreground"
        >
          {{ room.animalName }} 문의
        </span>
        <span class="truncate">
          <template v-if="room.status === 'CLOSED'">종료된 상담</template>
          <template v-else-if="room.status === 'CANCELLED'">취소된 문의</template>
          <template v-else-if="draft && !selected && room.canManage !== false">
            작성 중 · {{ draft }}
          </template>
          <template v-else>{{ room.lastMessage }}</template>
        </span>
        <span
          v-if="room.unread && room.canManage !== false"
          class="ml-auto min-w-5 shrink-0 rounded-full bg-primary px-1.5 text-center text-xs leading-5 font-bold text-white"
        >
          {{ room.unread }}
        </span>
      </span>
      <ChatHandler v-if="staff && room.handler" :handler="room.handler" />
    </span>
  </button>
</template>
