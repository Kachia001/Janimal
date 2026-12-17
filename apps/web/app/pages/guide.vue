<script setup lang="ts">
import { ArrowRight, HeartHandshake, House, MessageCircleHeart, Search } from '@lucide/vue'

const ADOPTION_STEPS = [
  {
    icon: Search,
    title: '동물 찾기',
    copy: '종류별로 동물을 둘러보고 나이와 성격, 생활 습관을 살펴보세요. 하트를 누르면 관심 동물에 저장돼요.',
  },
  {
    icon: MessageCircleHeart,
    title: '문의와 신청',
    copy: '로그인 후 동물 상세 화면에서 담당자에게 궁금한 점을 물어보세요. 입양을 결정했다면 입양 신청을 눌러 가족과 주거 환경을 소개해 주세요.',
  },
  {
    icon: HeartHandshake,
    title: '상담과 만남',
    copy: '나의 신청에서 답변과 심사 결과를 확인하세요. 담당자와 돌봄 계획을 이야기하고 직접 만날 일정을 정해요.',
  },
  {
    icon: House,
    title: '가족 맞이하기',
    copy: '입양이 확정되면 익숙한 먹이와 편하게 쉴 공간을 준비하세요. 새로운 가족과 집에 천천히 적응할 시간을 주세요.',
  },
]
const ADOPTION_CHECKLIST = [
  '함께 사는 가족 모두와 입양을 상의했어요.',
  '집에서 동물을 키울 수 있는지 확인했어요.',
  '매일 돌봄에 쓸 시간과 비용을 계획했어요.',
  '집을 비울 때 돌봐 줄 사람을 정했어요.',
]

const guideSteps = useSlideIn()
const checked = ref<string[]>([])
</script>

<template>
  <div>
    <InfoBanner
      title="입양 가이드"
      description="첫 만남부터 가족이 되는 날까지, 네 단계를 알아보세요."
      photo="dog"
    />
    <div class="wrap grid items-start gap-12 py-12 lg:grid-cols-[1.35fr_1fr] lg:gap-20 lg:py-18">
      <section>
        <h2 class="section-title">입양 절차</h2>
        <ol class="mt-8 grid gap-8">
          <li
            v-for="(step, i) in ADOPTION_STEPS"
            :key="step.title"
            :ref="guideSteps"
            class="relative flex gap-4 sm:gap-6"
          >
            <div class="flex flex-col items-center">
              <div
                class="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-primary sm:size-15"
              >
                <component :is="step.icon" class="size-6 sm:size-7" :stroke-width="1.8" />
              </div>
              <div
                v-if="i < ADOPTION_STEPS.length - 1"
                class="mt-2 -mb-6 flex-1 border-l border-dashed border-primary/40"
              />
            </div>
            <div>
              <h3 class="mb-2 text-xl font-bold">
                <span class="mr-2 text-primary">0{{ i + 1 }}</span>
                {{ step.title }}
              </h3>
              <p class="leading-7 text-muted-foreground">{{ step.copy }}</p>
            </div>
          </li>
        </ol>
      </section>
      <aside class="rounded-3xl bg-[#fff7eb] p-6 sm:p-9">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-2xl font-bold tracking-tight">입양 전 체크리스트</h2>
          <span
            aria-live="polite"
            class="shrink-0 font-bold text-secondary-foreground tabular-nums"
          >
            {{ checked.length }} / {{ ADOPTION_CHECKLIST.length }}
          </span>
        </div>
        <div class="mt-5 h-1.5 overflow-hidden rounded-full bg-[#efdfce]">
          <div
            class="h-full rounded-full bg-primary transition-[width] duration-300"
            :style="{ width: (checked.length / ADOPTION_CHECKLIST.length) * 100 + '%' }"
          />
        </div>
        <div class="my-7 grid gap-4">
          <label
            v-for="item in ADOPTION_CHECKLIST"
            :key="item"
            class="flex cursor-pointer items-start gap-3 leading-6"
          >
            <input
              v-model="checked"
              type="checkbox"
              :value="item"
              class="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary"
            />
            {{ item }}
          </label>
        </div>
        <UiButton as-child class="action w-full">
          <NuxtLink to="/animals">
            입양 동물 만나기
            <ArrowRight class="size-5" />
          </NuxtLink>
        </UiButton>
        <NuxtLink
          to="/faq"
          class="mt-5 block text-center text-sm font-semibold underline underline-offset-4 hover:text-primary"
        >
          자주 묻는 질문 보기
        </NuxtLink>
      </aside>
    </div>
  </div>
</template>
