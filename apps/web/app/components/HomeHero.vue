<script setup lang="ts">
import { ArrowRight, ChevronLeft, ChevronRight } from '@lucide/vue'
import { useResizeObserver } from '@vueuse/core'

const SLIDE_DIRECTIONS = [-1, 1]
const HERO_SLIDES = [
  {
    photo: 'dog',
    alt: '햇살 가득한 들판을 달리는 강아지',
    lead: '작은 만남이',
    accent: '가족',
    end: '이 되는 순간',
    detail: '포근 동물보호센터에서 평생 함께할 친구를 만나보세요.',
    action: '입양 동물 만나기',
    url: '/animals',
  },
  {
    photo: 'cat',
    alt: '창가에서 쉬는 고양이',
    lead: '함께할 내일을',
    accent: '준비',
    end: '하는 시간',
    detail: '첫 만남부터 집에 오는 날까지, 입양 절차를 알아보세요.',
    action: '입양 가이드 보기',
    url: '/guide',
  },
  {
    photo: 'rabbit',
    alt: '풀밭에 앉은 토끼',
    lead: '처음이라 더',
    accent: '궁금',
    end: '한 이야기',
    detail: '입양을 고민하는 분들이 자주 묻는 질문을 모았어요.',
    action: '자주 묻는 질문',
    url: '/faq',
  },
]

const hero = useTemplateRef('hero')
const art = useTemplateRef('art')
let startY = 0
useResizeObserver(hero, () => {
  startY = hero.value?.offsetTop ?? 0
})
// Keep the parallax layer on the same frame as the wheel-driven scroll.
useWheelFrame((y) => {
  art.value?.style.setProperty('--wheel-offset', Math.max(0, y - startY) * 0.16 + 'px')
})
const index = ref(0)
const slide = computed(() => HERO_SLIDES[index.value]!)
function move(by: number) {
  index.value = (index.value + by + HERO_SLIDES.length) % HERO_SLIDES.length
}
let start: Touch | undefined
function swipe(e: TouchEvent) {
  const origin = start
  start = undefined
  const end = e.changedTouches[0]
  if (!origin || !end || origin.identifier !== end.identifier) return
  const dx = end.clientX - origin.clientX
  const dy = end.clientY - origin.clientY
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.3) move(dx > 0 ? -1 : 1)
}
</script>
<template>
  <section
    ref="hero"
    class="hero relative isolate overflow-hidden"
    aria-label="입양 안내"
    aria-roledescription="슬라이드"
    @touchstart.passive="start = $event.touches.length === 1 ? $event.touches[0] : undefined"
    @touchcancel.passive="start = undefined"
    @touchend.passive="swipe"
  >
    <div ref="art" class="hero-art absolute inset-0 -z-10">
      <Transition name="photo">
        <img
          :key="slide.photo"
          :src="'/images/hero-' + slide.photo + '.webp'"
          :alt="slide.alt"
          fetchpriority="high"
          class="hero-photo absolute inset-0 size-full object-cover"
        />
      </Transition>
      <div class="wash absolute inset-0" />
    </div>
    <div class="wrap relative flex h-full flex-col justify-center">
      <div aria-live="polite" class="intro">
        <h1
          class="relative w-fit text-[clamp(40px,4.45vw,68px)] leading-[1.17] font-[810] tracking-[-.06em]"
        >
          <span class="relative inline-block">
            {{ slide.lead }}
            <svg
              class="doodle absolute text-primary"
              viewBox="0 0 60 58"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M16 47C10 37-1 7 10 6c9-1 13 16 13 16S35 1 46 8c15 10-12 29-30 39Z"
                stroke="currentColor"
                stroke-width="4.4"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </span>
          <br />
          <!-- prettier-ignore -->
          <span><span class="text-primary">{{ slide.accent }}</span>{{ slide.end }}</span>
        </h1>
        <p
          class="mt-4 text-[clamp(16px,1.3vw,20px)] font-medium tracking-[-.035em] text-[#58564e] md:mt-5"
        >
          {{ slide.detail }}
        </p>
        <UiButton
          as-child
          class="mt-7 h-[54px] gap-5 rounded-full text-[17px] font-bold shadow-sm has-[>svg]:px-7 hover:-translate-y-0.5"
        >
          <NuxtLink :to="slide.url">
            {{ slide.action }}
            <ArrowRight class="size-5" />
          </NuxtLink>
        </UiButton>
      </div>
      <div class="controls flex items-center gap-3 text-[14px] font-bold tabular-nums">
        <span>0{{ index + 1 }}</span>
        <span class="h-[2px] w-22 bg-black/15">
          <span
            class="block h-full bg-foreground transition-all duration-300"
            :style="{ width: ((index + 1) * 100) / HERO_SLIDES.length + '%' }"
          />
        </span>
        <span class="text-[#777468]">0{{ HERO_SLIDES.length }}</span>
        <div class="ml-2 flex gap-2">
          <button
            v-for="by in SLIDE_DIRECTIONS"
            :key="by"
            :aria-label="by === 1 ? '다음 슬라이드' : '이전 슬라이드'"
            class="grid size-[34px] place-items-center rounded-full border border-black/20 hover:bg-white"
            @click="move(by)"
          >
            <component :is="by === 1 ? ChevronRight : ChevronLeft" class="size-[18px]" />
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
<style scoped>
.hero {
  height: clamp(435px, 34vw, 565px);
  background: #fff4dc;
  touch-action: pan-y pinch-zoom;
}
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) and (animation-range: exit) {
    .hero {
      view-timeline-name: --hero;
    }
    .hero-art {
      animation: hero-drift linear both;
      animation-timeline: --hero;
      animation-range: exit 0% exit 100%;
    }
    .lenis-smooth .hero-art {
      animation: none;
      transform: translateY(min(var(--wheel-offset, 0px), 16%));
    }
    @keyframes hero-drift {
      from {
        transform: translateY(0);
      }
      to {
        transform: translateY(16%);
      }
    }
  }
}
.hero-photo {
  object-position: 55% top;
}
.wash {
  background: linear-gradient(
    90deg,
    #fff6e3 0%,
    rgba(255, 246, 227, 0.95) 17%,
    rgba(255, 246, 227, 0.74) 34%,
    rgba(255, 246, 227, 0.05) 59%,
    transparent 75%
  );
}
.doodle {
  width: 0.83em;
  top: -0.12em;
  left: calc(100% + 0.09em);
  transform: rotate(10deg);
}
.controls {
  margin-top: clamp(26px, 3.2vw, 59px);
}
.photo-enter-active,
.photo-leave-active {
  transition: opacity 0.5s;
}
.photo-enter-from,
.photo-leave-to {
  opacity: 0;
}
@media (min-width: 1024px) and (max-height: 820px) {
  .hero {
    height: clamp(385px, 51vh, 420px);
  }
  .intro h1 {
    font-size: clamp(48px, 4.1vw, 56px);
  }
  .intro a {
    margin-top: 21px;
    height: 49px;
  }
  .controls {
    margin-top: 24px;
  }
}
@media (min-width: 1850px) {
  .hero-photo {
    object-position: center 28%;
  }
}
@media (max-width: 1023px) {
  .hero-photo {
    object-position: 59% top;
  }
  .wash {
    background: linear-gradient(90deg, #fff6e3 0%, #fff6e3e6 28%, transparent 69%);
  }
  .intro p {
    max-width: 300px;
  }
}
@media (max-width: 767px) {
  .hero {
    height: 525px;
  }
  .hero-photo {
    top: auto;
    height: 61%;
    object-position: 79% top;
  }
  .wrap {
    justify-content: flex-start;
    padding-top: 36px;
  }
  .wash {
    background: linear-gradient(#fff4df 0%, #fff4df 39%, transparent 57%);
  }

  .intro p {
    font-size: 15px;
    max-width: none;
    margin-top: 12px;
  }
  .intro a {
    margin-top: 18px;
    height: 45px;
    font-size: 15px;
    padding-inline: 21px;
    gap: 12px;
  }
  .controls {
    position: absolute;
    bottom: 18px;
    left: 0;
    border-radius: 99px;
    background: #fffdf2eb;
    padding: 5px 9px 5px 14px;
    gap: 7px;
    font-size: 12px;
  }
  .controls span:nth-child(2) {
    width: 46px;
  }
  .controls div {
    gap: 0;
    margin-left: 0;
  }
  .controls button {
    border: 0;
    width: 28px;
    height: 28px;
  }
}
@media (max-width: 360px) {
  .intro p {
    font-size: 13px;
  }
}
</style>
