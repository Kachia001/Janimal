<script setup lang="ts">
import { ArrowRight, Cat, Dog, Heart, LayoutGrid, PawPrint, Rabbit, Search } from '@lucide/vue'
import { useDebounceFn } from '@vueuse/core'

const ANIMAL_FILTERS = [
  { name: '전체', icon: LayoutGrid },
  { name: '강아지', icon: Dog },
  { name: '고양이', icon: Cat },
  { name: '기타', icon: Rabbit },
]

const props = defineProps<{ preview?: boolean; favorites?: boolean }>()
const route = useRoute()
const localFilter = ref('전체')
const filter = computed(() =>
  props.preview || props.favorites
    ? localFilter.value
    : (ANIMAL_FILTERS.find((f) => f.name === route.query.category)?.name ?? '전체'),
)
function selectCategory(name: string) {
  if (props.preview || props.favorites) {
    localFilter.value = name
    return
  }
  return navigateTo({
    path: route.path,
    query: { ...route.query, category: name === '전체' ? undefined : name },
    hash: route.hash,
  })
}
const { search, results, demo, error, refresh, status } = useAnimals(props.favorites, filter)
const scheduleSearch = useDebounceFn((value: string) => {
  search.value = value
}, 280)

function updateSearch(value: string | number) {
  if (value) scheduleSearch(String(value))
  else {
    scheduleSearch.cancel()
    search.value = ''
  }
}
function submitSearch(event: KeyboardEvent) {
  if (event.isComposing) return
  scheduleSearch.cancel()
  search.value = (event.target as HTMLInputElement).value
}
const count = ref(12)
const cards = useSlideIn()
watch([filter, search], () => (count.value = 12))
</script>
<template>
  <section id="animals" class="wrap gallery pt-10 pb-16 lg:pt-13 lg:pb-21">
    <div class="flex items-center justify-between">
      <component :is="preview ? 'h2' : 'h1'" class="section-title flex items-center gap-2.5">
        <template v-if="favorites">관심 동물</template>
        <template v-else-if="preview">가족을 기다려요</template>
        <template v-else>입양 동물</template>
        <component
          :is="favorites ? Heart : PawPrint"
          class="size-[.9em] rotate-12 fill-current text-primary"
          :stroke-width="1.5"
        />
      </component>
      <NuxtLink
        v-if="preview || favorites"
        :to="{ path: '/animals', query: filter === '전체' ? {} : { category: filter } }"
        class="inline-flex items-center gap-2 text-sm font-semibold text-[#595955] hover:text-primary sm:text-base"
      >
        전체 보기
        <ArrowRight class="size-4.5" />
      </NuxtLink>
    </div>
    <div class="my-5 flex flex-wrap items-center justify-between gap-4 sm:mt-6 sm:mb-7">
      <div class="flex gap-1.5 sm:gap-2.5" role="group" aria-label="동물 종류">
        <button
          v-for="item in ANIMAL_FILTERS"
          :key="item.name"
          :aria-pressed="filter === item.name"
          class="flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold sm:h-10.5 sm:gap-2 sm:px-5 sm:text-[16px]"
          :class="
            filter === item.name
              ? 'border-foreground bg-foreground text-white'
              : 'border-[#dededb] text-[#535350] hover:bg-muted'
          "
          @click="selectCategory(item.name)"
        >
          <component :is="item.icon" class="size-4 sm:size-4.75" :stroke-width="1.8" />
          {{ item.name }}
        </button>
      </div>
      <label v-if="!preview" class="relative w-full lg:w-72">
        <Search class="absolute top-3 left-4 size-5 text-muted-foreground" />
        <UiInput
          type="search"
          name="search"
          aria-label="이름, 품종 검색"
          class="h-11 rounded-full pl-11"
          placeholder="이름이나 품종을 검색하세요"
          @update:model-value="updateSearch"
          @keydown.enter="submitSearch"
        />
      </label>
    </div>
    <div v-if="status === 'pending' && !results.length" class="notice">
      동물 정보를 불러오고 있어요.
    </div>
    <div
      v-else-if="results.length"
      class="grid grid-cols-2 gap-x-3.5 gap-y-8 sm:gap-x-6 lg:grid-cols-4"
    >
      <AnimalCard
        v-for="animal in results.slice(0, preview ? 4 : count)"
        :key="animal.id"
        :ref="cards"
        :animal="animal"
      />
    </div>
    <p v-else class="notice py-12 text-center">
      <template v-if="favorites && !search && filter === '전체'">
        마음에 드는 동물의 하트를 눌러 이곳에 모아 보세요.
      </template>
      <template v-else>조건에 맞는 동물이 없어요.</template>
    </p>
    <UiButton
      v-if="!preview && results.length > count"
      variant="outline"
      class="action mx-auto mt-9 flex"
      @click="count += 12"
    >
      더 보기
    </UiButton>
    <p v-if="error || (demo && results.length)" class="mt-5 text-sm text-muted-foreground">
      <template v-if="error">동물 정보를 불러오지 못했습니다.</template>
      <template v-else>현재 입양 가능한 동물이 없어 예시를 표시합니다.</template>
      <button class="ml-2 font-semibold underline underline-offset-4" @click="refresh()">
        새로고침
      </button>
    </p>
  </section>
</template>
<style scoped>
@media (min-width: 1024px) and (max-height: 820px) {
  .gallery {
    padding-top: 34px;
  }
  .gallery > div:nth-child(2) {
    margin-block: 17px 21px;
  }
}
@media (max-width: 380px) {
  [role='group'] button {
    font-size: 13px;
    padding-inline: 9px;
    gap: 4px;
  }
}
</style>
