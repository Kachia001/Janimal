<script setup lang="ts">
import { Menu, PawPrint, ChevronRight, UserRound } from '@lucide/vue'
import { useMediaQuery } from '@vueuse/core'

definePageMeta({ layout: false })
const account = useAccountStore()
const route = useRoute()
const collapsed = ref(false)
const mobileOpen = ref(false)
const desktop = useMediaQuery('(min-width: 1024px)')
const title = computed(
  () => ADMIN_MENU.find((item) => item.to === route.path.replace(/\/$/, ''))?.title ?? '관리자',
)
useSeoMeta({ title: () => title.value + ' | 포근 관리자', robots: 'noindex' })
watch([desktop, () => route.path], () => {
  mobileOpen.value = false
})
</script>
<template>
  <div class="min-h-dvh bg-[#f7f8f7]">
    <div v-if="!account.staff" class="mx-auto grid max-w-lg gap-6 px-5 py-20 text-center">
      <NuxtLink to="/" class="mx-auto flex items-center gap-2 text-2xl font-extrabold">
        <PawPrint class="size-7 -rotate-12 fill-current text-primary" />
        포근
      </NuxtLink>
      <h1 class="text-xl font-bold">관리자 페이지</h1>
      <AccountGate staff />
      <NuxtLink to="/" class="text-sm text-muted-foreground underline">홈페이지로 이동</NuxtLink>
    </div>
    <div v-else :key="account.member?.id" class="flex min-h-dvh">
      <aside
        class="sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-r bg-white motion-safe:transition-[width] motion-safe:duration-200 lg:flex"
        :class="collapsed ? 'w-20' : 'w-64'"
      >
        <div class="mb-5 flex h-20 shrink-0 items-center gap-2 px-5">
          <button
            type="button"
            :aria-label="collapsed ? '관리자 메뉴 펼치기' : '관리자 메뉴 접기'"
            :aria-expanded="!collapsed"
            class="grid size-10 shrink-0 place-items-center rounded-xl hover:bg-muted"
            @click="collapsed = !collapsed"
          >
            <Menu class="size-[22px]" />
          </button>
          <NuxtLink
            v-if="!collapsed"
            to="/admin"
            class="flex items-center gap-1 whitespace-nowrap text-[27px] font-[900] tracking-[-.06em]"
          >
            <PawPrint class="size-7 -rotate-12 fill-current text-primary" />
            포근
            <span class="ml-1.5 mt-1 text-sm font-semibold tracking-tight text-muted-foreground">
              관리자
            </span>
          </NuxtLink>
        </div>
        <AdminMenu :collapsed="collapsed" />
      </aside>
      <div class="min-w-0 flex-1">
        <header
          class="flex h-16 items-center gap-2 border-b bg-white px-3 sm:h-20 sm:px-7 xl:px-10"
        >
          <UiDialog v-model:open="mobileOpen">
            <UiDialogTrigger as-child>
              <button
                class="grid size-10 place-items-center rounded-xl hover:bg-muted lg:hidden"
                aria-label="관리자 메뉴 열기"
              >
                <Menu class="size-[22px]" />
              </button>
            </UiDialogTrigger>
            <UiDialogContent
              class="admin-drawer inset-y-0 left-0 flex h-dvh w-[min(84vw,300px)] translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0"
            >
              <UiDialogTitle
                class="mb-4 flex h-[68px] items-center gap-2 px-7 text-xl font-extrabold"
              >
                <PawPrint class="size-6 -rotate-12 fill-current text-primary" />
                포근 관리자
              </UiDialogTitle>
              <UiDialogDescription class="sr-only">
                이동할 관리자 메뉴를 선택하세요.
              </UiDialogDescription>
              <AdminMenu @select="mobileOpen = false" />
            </UiDialogContent>
          </UiDialog>
          <h1 class="text-xl font-bold tracking-tight sm:text-2xl">{{ title }}</h1>
          <NuxtLink
            v-if="account.member"
            to="/mypage"
            aria-label="내 계정"
            class="ml-auto flex max-w-[44%] items-center gap-2.5 rounded-xl p-1.5 text-sm hover:bg-muted"
          >
            <span
              class="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground"
            >
              <UserRound class="size-[19px]" />
            </span>
            <span class="hidden min-w-0 sm:block">
              <strong class="block truncate">
                {{ account.member.displayName || account.member.email.split('@')[0] }}
              </strong>
              <span class="text-xs text-muted-foreground">
                {{ ROLE_LABELS[account.member.role] }}
              </span>
            </span>
            <ChevronRight class="hidden size-4 shrink-0 text-muted-foreground sm:block" />
          </NuxtLink>
        </header>
        <main class="mx-auto max-w-[1500px] p-4 sm:p-7 xl:p-10">
          <NuxtPage />
        </main>
      </div>
    </div>
  </div>
</template>
<style>
.admin-drawer[data-slot='dialog-content'] {
  top: 0;
  --dialog-offset: translateX(-100%);
}
</style>
