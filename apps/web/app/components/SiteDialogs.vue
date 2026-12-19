<script setup lang="ts">
import { Heart, PawPrint, MessageCircle } from '@lucide/vue'
import { traits } from '~/utils/animals'
const site = useSiteStore()
const account = useAccountStore()
const photo = ref(0)
const panelBody = useTemplateRef('panelBody')
watch(
  () => site.selected,
  () => (photo.value = 0),
)
const pet = computed(() => site.selected)
const action = computed(() => (site.intent === 'ADOPTION' ? '입양 신청' : '문의'))
const info = computed(() => ({
  login: [
    '로그인',
    site.intent
      ? pet.value?.name + ' · ' + action.value + ' 진행을 위해 로그인해 주세요.'
      : '포근에 오신 것을 환영합니다.',
  ],
  recover: ['비밀번호 재설정', '가입한 이메일로 인증 코드를 받아 새 비밀번호를 설정하세요.'],
  signup: ['회원가입', '포근에서 평생 함께할 친구를 찾아보세요.'],
  animal: [pet.value?.name, pet.value && traits(pet.value)],
  apply: [action.value, pet.value?.name + ' · ' + pet.value?.species],
  success: ['접수가 완료되었어요', '나의 신청에서 답변과 진행 상태를 확인해 주세요.'],
}))
const current = computed(() => (site.panel ? info.value[site.panel] : []))
watch(
  () => site.panel,
  async (panel, previous) => {
    if (!panel || !previous) return
    await nextTick()
    const content = panelBody.value
    if (!content) return
    content.scrollTop = 0
    content.querySelector<HTMLElement>('input, textarea, a, button')?.focus({ preventScroll: true })
  },
)
const route = useRoute()
watch(
  () => route.fullPath,
  () => site.close(),
)
</script>
<template>
  <UiDialog
    :open="!!site.panel && !site.closing"
    @update:open="
      (value) => {
        if (!value && !site.busy) site.close()
      }
    "
  >
    <UiDialogContent
      :show-close-button="!site.busy"
      class="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-3xl border-0 p-0 shadow-xl sm:max-w-[450px]"
      @close-auto-focus="site.finishClose"
    >
      <UiDialogHeader class="pt-6 pr-16 pl-6 text-left sm:pt-8 sm:pr-17 sm:pl-8">
        <UiDialogTitle class="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <PawPrint class="size-6 shrink-0 -rotate-12 fill-current text-primary" />
          {{ current[0] }}
        </UiDialogTitle>
      </UiDialogHeader>
      <div
        ref="panelBody"
        class="grid min-w-0 gap-5 overflow-y-auto overscroll-contain px-6 pt-2 pb-6 sm:px-8 sm:pb-8"
      >
        <UiDialogDescription class="text-base">{{ current[1] }}</UiDialogDescription>
        <PasswordReset v-if="site.panel === 'recover'" />
        <AccountForm v-else-if="site.panel === 'login' || site.panel === 'signup'" />
        <template v-else-if="site.panel === 'animal' && pet">
          <div class="relative">
            <img
              v-if="pet.imageUrl"
              :src="photo ? pet.imageUrl + '?photo=' + photo : pet.imageUrl"
              :alt="pet.name"
              class="h-[min(36dvh,300px)] w-full rounded-2xl bg-muted object-cover [@media(max-height:640px)]:object-contain"
            />
            <button
              v-if="account.showMemberActions"
              class="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-white"
              aria-label="관심 동물"
              :aria-pressed="site.isFavorite(pet)"
              @click="site.toggle(pet)"
            >
              <Heart
                class="size-5"
                :class="site.isFavorite(pet) ? 'text-primary fill-primary' : ''"
              />
            </button>
          </div>
          <div v-if="(pet.photoCount ?? 0) > 1" class="flex flex-wrap gap-2">
            <button
              v-for="i in pet.photoCount"
              :key="i"
              :aria-label="i + '번째 사진 보기'"
              :aria-pressed="photo === i - 1"
              class="rounded-lg aria-pressed:ring-2 aria-pressed:ring-primary"
              @click="photo = i - 1"
            >
              <img
                :src="pet.imageUrl + '?photo=' + (i - 1)"
                alt=""
                class="size-12 rounded-lg object-cover"
              />
            </button>
          </div>
          <p
            v-if="!pet.example && pet.imageUrl && !pet.photoCount"
            class="text-sm text-muted-foreground"
          >
            사진은 종류에 따라 자동 배정된 예시입니다.
            <template v-if="account.showMemberActions">
              실제 모습은 담당자에게 문의해 주세요.
            </template>
          </p>
          <p v-if="pet.description" class="leading-7 whitespace-pre-line">{{ pet.description }}</p>
          <template v-if="account.showMemberActions">
            <template v-if="pet.example">
              <p class="notice">
                예시 동물의 하트는 이 브라우저에 저장돼요. 실제 등록된 동물만 문의와 입양 신청을 할
                수 있어요.
              </p>
              <UiButton as-child class="action">
                <NuxtLink to="/guide" @click="site.close">입양 절차 알아보기</NuxtLink>
              </UiButton>
            </template>
            <div v-else class="grid grid-cols-2 gap-2 max-[380px]:[&>.action]:px-2!">
              <UiButton variant="secondary" class="action" @click="site.apply('INQUIRY')">
                <MessageCircle />
                1:1 문의
              </UiButton>
              <UiButton
                class="action"
                :disabled="pet.adoptionAvailable === false"
                @click="site.apply('ADOPTION')"
              >
                {{ pet.adoptionAvailable === false ? '입양 마감' : '입양 신청' }}
              </UiButton>
            </div>
          </template>
        </template>
        <ApplicationForm v-else-if="site.panel === 'apply'" :action="action" />
        <UiButton v-else-if="site.panel === 'success'" as-child class="action">
          <NuxtLink to="/desktop" @click="site.close">나의 신청 보기</NuxtLink>
        </UiButton>
      </div>
    </UiDialogContent>
  </UiDialog>
</template>
