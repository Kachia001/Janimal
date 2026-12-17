<script setup lang="ts">
import { ArrowUp, PawPrint } from '@lucide/vue'
</script>

<template>
  <footer class="bg-[#f5f5f5] pt-12 pb-8 text-sm md:pb-5">
    <div class="wrap">
      <NuxtLink to="/" aria-label="포근 동물보호센터 홈" class="flex w-fit items-center gap-3">
        <PawPrint
          class="size-12 -rotate-12 fill-current text-primary md:size-15"
          :stroke-width="1.6"
        />
        <span class="grid gap-1.5 text-center">
          <span
            class="text-[22px] leading-none font-extrabold tracking-tight text-primary md:text-[27px]"
          >
            포근 동물보호센터
          </span>
          <span
            class="rounded-full bg-accent-foreground px-3 py-1 text-xs font-semibold text-white md:text-[13px]"
          >
            보호동물 소개 · 입양 상담 · 입양 신청
          </span>
        </span>
      </NuxtLink>

      <div class="mt-9 grid gap-7 text-[13px] leading-6 md:mt-6 md:grid-cols-[1fr_auto]">
        <div>
          <h2 class="mb-2 text-[15px] font-bold">프로젝트 소개</h2>
          <p>포근은 보호동물 입양 과정을 체험할 수 있도록 만든 개인 포트폴리오입니다.</p>
          <p>이곳에서 진행한 상담과 신청은 실제 입양으로 이어지지 않습니다.</p>
        </div>
        <div>
          <h2 class="mb-2 text-[15px] font-bold">개발자 정보</h2>
          <address class="space-y-2 not-italic">
            <p>
              <strong class="mr-2 font-semibold">개발자</strong>
              <span>Kachia(김명진)</span>
            </p>
            <p>
              <strong class="block font-semibold">문의 이메일</strong>
              <a href="mailto:kmjok7@gmail.com" class="underline-offset-4 hover:underline">
                kmjok7@gmail.com
              </a>
            </p>
          </address>
        </div>
      </div>

      <nav
        aria-label="하단 메뉴"
        class="mt-10 flex flex-wrap gap-x-5 gap-y-2 text-muted-foreground md:mt-6"
      >
        <NuxtLink to="/about" class="hover:text-foreground">센터 소개</NuxtLink>
        <NuxtLink to="/animals" class="hover:text-foreground">입양 동물</NuxtLink>
        <NuxtLink to="/guide" class="hover:text-foreground">입양 가이드</NuxtLink>
        <NuxtLink to="/faq" class="hover:text-foreground">자주 묻는 질문</NuxtLink>
      </nav>
      <div
        class="mt-5 flex items-center justify-between gap-4 text-[13px] text-muted-foreground md:mt-2"
      >
        <p>Copyright © Kachia. All Rights Reserved.</p>
        <a
          href="#top"
          aria-label="맨 위로"
          class="grid size-11 shrink-0 place-items-center rounded-full border border-black/15 bg-white text-foreground hover:text-primary"
        >
          <ArrowUp class="size-5" :stroke-width="3" />
        </a>
      </div>
    </div>
  </footer>
</template>
