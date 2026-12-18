<script setup lang="ts">
import { ArrowRight } from '@lucide/vue'

const FAQ_CATEGORIES = ['전체', '입양 신청', '문의', '관심 동물']
const FAQ_QUESTIONS = [
  {
    category: '입양 신청',
    title: '입양을 신청하려면 회원가입이 필요한가요?',
    answer:
      '동물 정보는 누구나 볼 수 있어요. 담당자와 문의를 주고받거나 입양을 신청할 때는 로그인이 필요해요.',
  },
  {
    category: '입양 신청',
    title: '입양 신청에는 어떤 내용을 적으면 되나요?',
    answer:
      '동물과 함께 살 가족, 생활 공간, 평소 집을 비우는 시간과 돌봄 계획을 적어 주세요. 입양을 결심한 이유도 함께 알려주시면 상담에 도움이 돼요.',
  },
  {
    category: '문의',
    title: '문의 답변과 신청 결과는 어디에서 확인하나요?',
    answer:
      '상단 말풍선 아이콘을 누르면 센터와 나눈 대화가 열려요. 입양 신청 진행 상태와 심사 결과는 나의 신청에서 확인할 수 있어요.',
    link: { to: '/chat', label: '1:1 채팅 보기' },
  },
  {
    category: '입양 신청',
    title: '입양 신청을 취소할 수 있나요?',
    answer:
      '검토 대기 중인 신청은 나의 신청에서 해당 항목을 열고 접수 취소를 누르면 돼요. 승인 후에도 인도 전까지 입양 포기를 선택하고 사유를 남길 수 있어요.',
  },
  {
    category: '문의',
    title: '사진이 실제 입양 대상 동물의 모습인가요?',
    answer:
      '예시 사진이라고 표시된 이미지는 동물 종류에 따라 자동으로 배정한 사진이에요. 실제 모습이나 특징은 동물 상세에서 1:1 문의를 눌러 담당자에게 확인해 주세요.',
  },
  {
    category: '문의',
    title: '예시 사진이 있는 동물도 문의하거나 입양을 신청할 수 있나요?',
    answer:
      '‘예시 사진’은 사진에만 해당하는 표시예요. 센터에 등록된 테스트용 동물도 문의할 수 있고, 입양 마감 전에는 신청도 가능해요. 이름 옆에 ‘예시’라고 표시된 동물은 조회 전용이라 문의하거나 입양을 신청할 수 없어요.',
  },
  {
    category: '관심 동물',
    title: '관심 동물은 어떻게 저장되나요?',
    answer:
      '로그인 후 누른 하트는 계정에 저장돼 다른 기기에서도 볼 수 있어요. 로그인 전의 관심 목록은 이 브라우저에서만 유지돼요.',
    link: { to: '/favorites', label: '관심 동물 보기' },
  },
]

const faqItems = useSlideIn()
const account = useAccountStore()
const selected = ref('전체')
const visibleQuestions = computed(() =>
  FAQ_QUESTIONS.filter((item) => selected.value === '전체' || item.category === selected.value),
)
</script>

<template>
  <div>
    <InfoBanner
      title="자주 묻는 질문"
      description="입양과 상담에 대한 궁금증을 풀어보세요."
      photo="rabbit"
    />
    <section aria-label="질문과 답변" class="wrap max-w-[920px] py-10 sm:py-16">
      <div role="group" aria-label="질문 분류" class="mb-6 flex flex-wrap gap-2">
        <button
          v-for="category in FAQ_CATEGORIES"
          :key="category"
          :aria-pressed="selected === category"
          class="rounded-full border px-3 py-2 text-sm font-semibold sm:px-5 sm:text-base"
          :class="
            selected === category
              ? 'border-foreground bg-foreground text-white'
              : 'text-muted-foreground hover:bg-muted'
          "
          @click="selected = category"
        >
          {{ category }}
        </button>
      </div>
      <UiAccordion type="multiple" class="border-y">
        <UiAccordionItem
          v-for="item in visibleQuestions"
          :key="item.title"
          :ref="faqItems"
          :value="item.title"
        >
          <UiAccordionTrigger class="items-center py-6 text-base font-semibold sm:text-lg">
            <span class="flex gap-4">
              <span aria-hidden="true" class="font-bold text-primary">Q</span>
              {{ item.title }}
            </span>
          </UiAccordionTrigger>
          <UiAccordionContent class="pr-6 pb-6 pl-8 text-base leading-7 text-muted-foreground">
            {{ item.answer }}
            <NuxtLink
              v-if="item.link && account.showMemberActions"
              :to="item.link.to"
              class="mt-3 flex w-fit items-center gap-1 font-semibold text-secondary-foreground"
            >
              {{ item.link.label }}
              <ArrowRight class="size-4" />
            </NuxtLink>
          </UiAccordionContent>
        </UiAccordionItem>
      </UiAccordion>
      <NuxtLink
        to="/guide"
        class="mt-8 flex w-fit items-center gap-2 font-semibold hover:text-primary"
      >
        입양 절차 알아보기
        <ArrowRight class="size-5" />
      </NuxtLink>
    </section>
  </div>
</template>
