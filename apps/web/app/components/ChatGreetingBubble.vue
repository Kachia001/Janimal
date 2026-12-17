<script setup lang="ts">
defineProps<{ message: string; staff?: boolean }>()
</script>
<template>
  <div class="flex items-start gap-2" data-slot="chat-greeting">
    <ChatCenterAvatar v-if="!staff" class="size-9" />
    <div class="min-w-0 flex-1" :class="{ 'flex flex-col items-end': staff }">
      <p
        class="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground"
      >
        <template v-if="!staff">포근 동물보호센터</template>
        <span class="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-secondary-foreground">
          자동 안내
        </span>
      </p>
      <p
        class="w-fit rounded-2xl px-4 py-2.5 text-[15px] leading-6 wrap-anywhere whitespace-pre-wrap"
        :class="
          staff
            ? 'max-w-[74%] rounded-tr-sm bg-[#ffdb85]'
            : 'max-w-full rounded-tl-sm bg-white shadow-xs sm:max-w-md'
        "
      >
        {{ message }}
      </p>
    </div>
  </div>
</template>
