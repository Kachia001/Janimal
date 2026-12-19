<script setup lang="ts">
import { Bell, Heart, Menu, MessageCircle, PawPrint, UserRound, X } from '@lucide/vue'
import { useEventListener, useMediaQuery } from '@vueuse/core'

const COUNT_BADGE_CLASS =
  'absolute top-0 right-0 min-w-4.5 rounded-full bg-action px-1 text-center text-[11px] leading-4.5 font-bold text-white tabular-nums ring-2 ring-white lg:-top-1 lg:-right-1.5'
const NAV_LINKS = [
  { to: '/about', label: '센터 소개' },
  { to: '/animals', label: '입양 동물' },
  { to: '/guide', label: '입양 가이드', legacyAnchor: 'guide' },
  { to: '/faq', label: '자주 묻는 질문', legacyAnchor: 'faq' },
]

const account = useAccountStore()
const site = useSiteStore()
const open = ref(false)
const menu = useTemplateRef('menu')
const toggle = useTemplateRef('toggle')
const desktop = useMediaQuery('(min-width: 64rem)')
const route = useRoute()
useChatBadge()
watch([() => route.fullPath, desktop], () => (open.value = false))
async function toggleMenu() {
  open.value = !open.value
  if (!open.value) return
  await nextTick()
  menu.value?.querySelector('a')?.focus({ preventScroll: true })
}
useEventListener('keydown', (event) => {
  if (open.value && event.key === 'Escape') {
    open.value = false
    toggle.value?.focus()
  }
})
useEventListener('focusin', (event) => {
  if (open.value && event.target !== toggle.value && !menu.value?.contains(event.target as Node))
    open.value = false
})
function openLogin() {
  open.value = false
  site.panel = 'login'
}
</script>
<template>
  <header class="relative z-20 bg-white">
    <div class="wrap flex h-17 items-center justify-between lg:h-20">
      <NuxtLink
        to="/"
        aria-label="포근 홈"
        class="flex items-center gap-1.5 text-[29px] leading-none font-[900] tracking-[-.065em] lg:text-[33px]"
        @click="open = false"
      >
        <PawPrint
          class="size-8 -rotate-12 fill-current text-primary lg:size-9"
          :stroke-width="1.6"
        />
        포근
      </NuxtLink>
      <nav
        id="site-menu"
        ref="menu"
        aria-label="주 메뉴"
        class="items-center text-[17px] font-semibold lg:flex lg:gap-[clamp(1.5rem,3vw,3.2rem)]"
        :class="
          open
            ? 'absolute inset-x-0 top-full grid max-h-[calc(100dvh-4.25rem)] gap-1 overflow-y-auto overscroll-contain border-t bg-white px-[5%] py-3 shadow-lg [&>*]:flex [&>*]:min-h-11 [&>*]:items-center'
            : 'hidden'
        "
        @click="open = false"
      >
        <NuxtLink
          v-for="link in NAV_LINKS"
          :id="link.legacyAnchor"
          :key="link.to"
          :to="link.to"
          class="hover:text-primary"
          exact-active-class="text-primary"
        >
          {{ link.label }}
        </NuxtLink>
        <NuxtLink
          v-if="account.staff"
          to="/admin"
          class="hover:text-primary"
          active-class="text-primary"
        >
          관리자
        </NuxtLink>
        <NuxtLink
          v-else-if="account.showMemberActions"
          to="/desktop"
          class="hover:text-primary"
          exact-active-class="text-primary"
        >
          나의 신청
        </NuxtLink>
        <button
          v-if="account.ready && !account.member"
          class="text-left text-action lg:hidden"
          @click="site.panel = 'signup'"
        >
          회원가입
        </button>
      </nav>
      <div class="header-actions flex items-center text-[15px] font-semibold sm:gap-2 lg:gap-5">
        <template v-if="account.showMemberActions">
          <NuxtLink
            v-if="account.member"
            to="/notifications"
            :aria-label="'알림함, 미확인 ' + site.unreadNotices + '건'"
            class="relative p-1 hover:text-primary"
            exact-active-class="text-primary"
          >
            <Bell class="size-[22px]" />
            <span v-if="site.unreadNotices" :class="COUNT_BADGE_CLASS">
              {{ site.unreadNotices }}
            </span>
          </NuxtLink>
          <NuxtLink
            to="/chat"
            :aria-label="
              site.unreadChats ? `1:1 채팅, 읽지 않은 메시지 ${site.unreadChats}개` : '1:1 채팅'
            "
            title="1:1 채팅"
            class="relative p-1 hover:text-primary"
            exact-active-class="text-primary"
            @click="open = false"
          >
            <MessageCircle class="size-[23px]" :stroke-width="1.8" />
            <span v-if="site.unreadChats" aria-hidden="true" :class="COUNT_BADGE_CLASS">
              {{ site.unreadChats }}
            </span>
          </NuxtLink>
          <NuxtLink
            to="/favorites"
            :aria-label="
              site.favorites.length ? `관심 동물 ${site.favorites.length}마리` : '관심 동물'
            "
            class="relative p-1 hover:text-primary"
            @click="open = false"
          >
            <Heart
              class="size-[23px]"
              :class="route.path === '/favorites' ? 'fill-primary text-primary' : ''"
              :stroke-width="1.8"
            />
            <span v-if="site.favorites.length" aria-hidden="true" :class="COUNT_BADGE_CLASS">
              {{ site.favorites.length }}
            </span>
          </NuxtLink>
          <span class="hidden h-4 w-px bg-border sm:block" />
        </template>
        <template v-if="account.ready && !account.member">
          <button class="hover:text-action max-lg:px-1" @click="openLogin">로그인</button>
          <UiButton
            class="hidden h-10 rounded-full px-5 text-[15px] font-semibold lg:flex"
            @click="site.panel = 'signup'"
          >
            회원가입
          </UiButton>
        </template>
        <NuxtLink
          v-else-if="account.member"
          to="/mypage"
          exact-active-class="text-primary"
          class="flex items-center gap-1 hover:text-primary"
          @click="open = false"
        >
          <UserRound class="size-5" />
          <span class="max-sm:sr-only">내 계정</span>
        </NuxtLink>
        <button
          ref="toggle"
          aria-controls="site-menu"
          :aria-expanded="open"
          aria-label="메뉴 열기 및 닫기"
          class="grid place-items-center lg:hidden"
          @click="toggleMenu"
        >
          <X v-if="open" />
          <Menu v-else />
        </button>
      </div>
    </div>
    <button
      v-if="open"
      tabindex="-1"
      aria-label="메뉴 닫기"
      class="absolute inset-x-0 top-full -z-10 h-screen bg-black/20 lg:hidden"
      @click="open = false"
    />
  </header>
</template>
<style scoped>
@media (width < 64rem) {
  .header-actions > :is(a, button) {
    min-width: 40px;
    min-height: 40px;
  }
  .header-actions > a {
    display: flex;
    align-items: center;
    justify-content: center;
  }
}
</style>
