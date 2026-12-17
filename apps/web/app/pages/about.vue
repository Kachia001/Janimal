<script setup lang="ts">
import { ArrowRight, ChevronRight } from '@lucide/vue'
</script>

<template>
  <div>
    <InfoBanner title="센터 소개" description="포근 동물보호센터를 소개합니다." photo="cat" />
    <section class="wrap grid items-center gap-8 py-12 md:grid-cols-2 md:gap-12 lg:gap-20 lg:py-20">
      <img
        src="/images/dog-1.webp"
        alt="나뭇잎을 입에 문 강아지"
        class="aspect-[4/3] w-full rounded-3xl object-cover"
      />
      <div>
        <h2 class="section-title">
          가족이 되기 전,
          <br />
          서로를 알아가는 시간
        </h2>
        <div class="my-6 grid gap-4 leading-7 text-muted-foreground lg:text-lg lg:leading-8">
          <p>
            포근은 가족을 기다리는 동물과 입양을 고민하는 사람을 연결합니다. 함께 살 친구를 찾을
            때는 그 친구가 어떤 하루를 보내는지부터 살펴보세요.
          </p>
          <p>
            산책할 때 어떤 길을 좋아하는지, 낯선 사람 앞에서는 어떻게 행동하는지 궁금하다면 동물
            소개에서 담당자에게 물어보세요. 우리 집의 일상과 잘 맞을지 함께 이야기할 수 있어요.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-5 lg:gap-7">
          <UiButton as-child class="action has-[>svg]:px-6">
            <NuxtLink to="/animals">
              입양 동물 만나기
              <ArrowRight class="size-5" />
            </NuxtLink>
          </UiButton>
          <NuxtLink
            to="/guide"
            class="inline-flex items-center gap-1 font-semibold hover:text-primary"
          >
            입양 가이드
            <ChevronRight class="size-4" />
          </NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>
