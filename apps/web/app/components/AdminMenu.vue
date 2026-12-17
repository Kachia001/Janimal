<script setup lang="ts">
import { ArrowUpRight, House } from '@lucide/vue'

defineProps<{ collapsed?: boolean }>()
const emit = defineEmits<{ select: [] }>()
</script>
<template>
  <nav
    class="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overflow-x-hidden px-4 pb-5"
    aria-label="관리자 메뉴"
  >
    <template v-for="(item, index) in ADMIN_MENU" :key="item.to">
      <div v-if="index === 3" class="my-3 border-t"></div>
      <NuxtLink
        :to="item.to"
        :title="collapsed ? item.title : undefined"
        :aria-label="item.title"
        exact-active-class="bg-secondary !text-secondary-foreground hover:bg-secondary"
        class="flex h-12 shrink-0 items-center gap-3.5 rounded-xl px-3.5 font-semibold whitespace-nowrap text-[#555650] hover:bg-muted"
        @click="emit('select')"
      >
        <component :is="item.icon" class="size-5 shrink-0" :stroke-width="1.9" />
        <span v-if="!collapsed">{{ item.title }}</span>
      </NuxtLink>
    </template>
    <div class="mt-auto pt-12">
      <NuxtLink
        to="/"
        title="홈페이지로 이동"
        aria-label="홈페이지로 이동"
        class="flex h-12 items-center gap-3.5 rounded-xl px-3.5 text-sm font-semibold whitespace-nowrap text-muted-foreground hover:bg-muted"
      >
        <House class="size-5 shrink-0" />
        <template v-if="!collapsed">
          홈페이지로 이동
          <ArrowUpRight class="ml-auto size-4" />
        </template>
      </NuxtLink>
    </div>
  </nav>
</template>
