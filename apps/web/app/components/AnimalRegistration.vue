<script setup lang="ts">
import { center, feedback, type Animal } from '~/services/center'
import { requiredText, useFormValidation } from '~/composables/useFormValidation'

const SPECIES_OPTIONS = ['개', '고양이', '토끼', '기타']
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const WEBP_QUALITY_STEPS = [0.85, 0.68, 0.48, 0.32]

const props = defineProps<{ animal?: Animal }>()
const emit = defineEmits<{ saved: [text: string]; busy: [value: boolean] }>()
const account = useAccountStore()
const pet = props.animal
const form = ref({
  species: pet?.species ?? '개',
  breed: pet?.breed ?? '',
  sex: pet?.sex ?? 'UNKNOWN',
  description: pet?.description ?? '',
})
const photos = ref(
  Array.from({ length: pet?.photoCount ?? 0 }, (_, i) => pet!.imageUrl + '?photo=' + i),
)
const dirty = ref(false)
const { errors, error, events, validate } = useFormValidation({
  name: requiredText('동물 이름을 입력해 주세요.'),
  age: (value) =>
    !value.trim() || (/^\d+$/.test(value.trim()) && Number(value) <= 1200)
      ? ''
      : '0~1,200 사이의 정수를 입력해 주세요.',
})
const busy = ref(false)
watch(busy, (value) => emit('busy', value), { flush: 'sync' })
async function convert(file: Blob) {
  const image = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 1200 / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of WEBP_QUALITY_STEPS) {
      const value = canvas.toDataURL('image/webp', quality)
      if (value.startsWith('data:image/webp;') && value.length <= 650000) return value
    }
    throw new Error()
  } finally {
    image.close()
  }
}
async function add(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (files.length + photos.value.length > 5) {
    error.value = '사진은 최대 5장까지 등록할 수 있어요.'
    return
  }
  error.value = ''
  busy.value = true
  try {
    const added: string[] = []
    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type) || file.size > 10 * 1024 * 1024)
        throw new Error()
      added.push(await convert(file))
    }
    photos.value.push(...added)
    dirty.value = true
  } catch {
    error.value = '사진을 처리하지 못했습니다. 10MB 이하 JPG, PNG, WebP를 선택하세요.'
  } finally {
    busy.value = false
  }
}
function change(index: number, cover = false) {
  const [photo] = photos.value.splice(index, 1)
  if (cover && photo) photos.value.unshift(photo)
  dirty.value = true
}
async function photoData(url: string) {
  if (url.startsWith('data:')) return url
  const res = await fetch(url)
  if (!res.ok) throw new Error()
  return convert(await res.blob())
}
async function register(event: SubmitEvent) {
  if (busy.value) return
  const values = validate(event)
  if (!values) return
  busy.value = true

  error.value = ''
  const name = values.name.trim()
  const age = values.age.trim()
  const { species, breed, sex, description } = form.value
  try {
    const input = {
      name,
      species,
      sex,
      breed: breed.trim() || null,
      ageMonths: age === '' ? null : Number(age),
      description: description.trim() || null,
      photos: dirty.value ? await Promise.all(photos.value.map(photoData)) : undefined,
    }
    if (pet) await center.updateAnimal(account.token, pet.id, input)
    else await center.register(account.token, input)
    emit('saved', name + (pet ? ' 정보를 수정했습니다.' : ' 등록을 완료했습니다.'))
  } catch (e) {
    error.value = feedback(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <form
    novalidate
    class="grid items-start gap-x-4 gap-y-3 sm:grid-cols-2"
    v-on="events"
    @submit.prevent="register"
  >
    <FormField
      name="name"
      :default-value="pet?.name"
      label="이름"
      required
      maxlength="80"
      :readonly="busy"
      :error="errors.name"
    />
    <label class="field">
      종류
      <select v-model="form.species">
        <option v-if="!SPECIES_OPTIONS.includes(form.species)">
          {{ form.species }}
        </option>
        <option v-for="species in SPECIES_OPTIONS" :key="species">{{ species }}</option>
      </select>
    </label>
    <label class="field">
      품종
      <UiInput v-model="form.breed" maxlength="80" />
    </label>
    <label class="field">
      성별
      <select v-model="form.sex">
        <option value="UNKNOWN">미상</option>
        <option value="MALE">수컷</option>
        <option value="FEMALE">암컷</option>
      </select>
    </label>
    <FormField
      name="age"
      :default-value="pet?.ageMonths ?? ''"
      label="나이 (개월)"
      inputmode="numeric"
      :readonly="busy"
      :error="errors.age"
    />
    <label class="field sm:col-span-2">
      소개
      <UiTextarea v-model="form.description" maxlength="2000" />
    </label>
    <fieldset :disabled="busy" class="grid gap-2 sm:col-span-2">
      <legend class="mb-2 text-sm font-semibold">사진 {{ photos.length }} / 5</legend>
      <div class="flex flex-wrap gap-3">
        <div v-for="(src, index) in photos" :key="index" class="grid gap-1 text-xs">
          <img :src="src" :alt="'사진 ' + (index + 1)" class="size-20 rounded-xl object-cover" />
          <strong v-if="!index" class="text-center text-primary">대표 사진</strong>
          <button v-else type="button" class="underline" @click="change(index, true)">
            대표로 설정
          </button>
          <button type="button" class="text-destructive" @click="change(index)">제거</button>
        </div>
      </div>
      <input
        v-if="photos.length < 5"
        type="file"
        aria-label="사진 선택"
        class="w-full text-sm file:mr-3 file:rounded-lg file:bg-secondary file:px-3 file:py-2"
        :accept="ALLOWED_IMAGE_TYPES.join(',')"
        multiple
        @change="add"
      />
      <p class="text-xs text-muted-foreground">
        장당 10MB 이하 JPG, PNG, WebP · 사진이 없으면 예시 사진이 표시됩니다.
      </p>
    </fieldset>
    <p v-if="error" class="text-destructive sm:col-span-2" role="alert">{{ error }}</p>
    <UiButton class="action sm:col-span-2" :disabled="busy">
      <template v-if="busy">처리 중…</template>
      <template v-else-if="pet">수정 저장</template>
      <template v-else>등록하기</template>
    </UiButton>
  </form>
</template>
