<script setup lang="ts">
import { Heart, PawPrint } from '@lucide/vue'
import type { Animal } from '~/services/center'
import { traits } from '~/utils/animals'
const props = defineProps<{ animal: Animal }>()
const site = useSiteStore()
const account = useAccountStore()
const favorite = computed(() => site.favorites.includes(props.animal.id))
const broken = ref(false)
</script>
<template>
  <article class="relative">
    <button class="group block w-full rounded-2xl text-left" @click="site.show(animal)">
      <span
        class="grid aspect-[1.07] place-items-center overflow-hidden rounded-2xl bg-accent sm:rounded-[21px]"
      >
        <img
          v-if="animal.imageUrl && !broken"
          :src="animal.imageUrl"
          alt=""
          loading="lazy"
          class="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          @error="broken = true"
        />
        <PawPrint v-else class="size-12 text-primary/50" />
      </span>
      <span
        class="mt-3 flex items-center gap-2 text-lg font-bold tracking-tight sm:mt-4 sm:text-[22px]"
      >
        <span v-if="animal.adoptionAvailable === false" class="text-xs text-muted-foreground">
          입양 마감
        </span>
        {{ animal.name }}
        <span
          v-if="animal.example || (animal.imageUrl && !animal.photoCount)"
          class="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground"
        >
          {{ animal.example ? '예시' : '예시 사진' }}
        </span>
      </span>
      <span class="mt-0.5 block text-[13px] text-muted-foreground sm:text-base">
        {{ traits(animal) }}
      </span>
    </button>
    <button
      v-if="account.showMemberActions && !(account.member && animal.example)"
      class="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-white/95 shadow-sm hover:scale-110 sm:top-3.5 sm:right-3.5 sm:size-10"
      :aria-label="animal.name + ' 관심 동물'"
      :aria-pressed="favorite"
      @click="site.toggle(animal.id)"
    >
      <Heart
        class="size-[18px] sm:size-[21px]"
        :class="favorite ? 'fill-primary text-primary' : 'text-foreground'"
        :stroke-width="1.8"
      />
    </button>
  </article>
</template>
