<script setup lang="ts">
import { center, feedback, type Animal } from '~/services/center'
import { traits } from '~/utils/animals'
import { Plus, Search } from '@lucide/vue'
const account = useAccountStore()
const items = ref<Animal[]>([])
const page = ref(1)
const pages = ref(0)
const total = ref(0)
const q = ref('')
const available = ref('')
const editing = ref<Animal>()
const removing = ref<Animal>()
const open = ref(false)
const busy = ref(false)
const message = ref('')
const error = ref('')
const revision = ref(0)
async function load(target = 1): Promise<void> {
  busy.value = true
  error.value = ''
  try {
    const data = await center.animalsAdmin(target, q.value.trim(), available.value)
    if (!data.items.length && target > 1) return await load(target - 1)
    items.value = data.items
    total.value = data.total
    page.value = target
    pages.value = data.totalPages
  } catch (e) {
    error.value = feedback(e)
  } finally {
    busy.value = false
  }
}
function edit(item?: Animal) {
  editing.value = item
  open.value = true
  message.value = ''
}
async function saved(text: string) {
  open.value = false
  revision.value++
  message.value = text
  if (!editing.value) {
    available.value = ''
    q.value = ''
  }
  await load(editing.value ? page.value : 1)
  await refreshNuxtData('animals')
}
async function remove() {
  if (!removing.value || busy.value) return
  busy.value = true
  try {
    await center.removeAnimal(account.token, removing.value.id)
    removing.value = undefined
    message.value = '목록에서 삭제했습니다.'
    await load(page.value)
    await refreshNuxtData('animals')
  } catch (e) {
    removing.value = undefined
    error.value =
      (e as { status?: number }).status === 409
        ? '대기 중인 문의·신청 또는 인도 전 승인 건을 먼저 처리해 주세요.'
        : feedback(e)
  } finally {
    busy.value = false
  }
}
onMounted(() => load())
</script>
<template>
  <section class="grid min-w-0 gap-5 rounded-2xl border bg-white p-4 sm:p-7">
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-bold">
        동물 관리
        <span class="text-primary">{{ total }}</span>
      </h2>
      <UiButton class="rounded-xl" @click="edit()">
        <Plus />
        새 동물 등록
      </UiButton>
    </div>
    <form class="@container flex flex-wrap gap-2" role="search" @submit.prevent="load()">
      <UiInput
        v-model="q"
        type="search"
        maxlength="80"
        placeholder="이름, 품종 또는 종류 검색"
        aria-label="동물 검색"
        class="h-11 rounded-xl @md:h-10 @md:flex-1"
      />
      <select
        v-model="available"
        class="h-11 min-w-0 flex-1 rounded-xl border px-3 text-base @md:h-10 @md:flex-none md:text-sm"
        aria-label="입양 가능 여부"
        :disabled="busy"
        @change="load()"
      >
        <option value="">전체 상태</option>
        <option value="true">입양 가능</option>
        <option value="false">입양 마감</option>
      </select>
      <UiButton
        type="submit"
        variant="outline"
        class="h-11 min-w-22 rounded-xl @md:h-10"
        :disabled="busy"
      >
        <Search />
        검색
      </UiButton>
    </form>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <p v-else-if="message" class="notice" role="status">{{ message }}</p>
    <p v-if="!busy && !items.length && !error" class="notice">조회된 동물이 없습니다.</p>
    <article
      v-for="item in items"
      :key="item.id"
      class="flex flex-wrap items-center gap-4 border-t pt-5"
    >
      <img
        v-if="item.imageUrl"
        :src="item.imageUrl + '?v=' + revision"
        alt=""
        class="size-16 rounded-xl object-cover"
      />
      <div class="min-w-32 flex-1">
        <strong>{{ item.name }}</strong>
        <span
          class="ml-2 rounded-lg px-2 py-1 text-xs"
          :class="item.adoptionAvailable ? 'bg-green-50 text-green-800' : 'bg-muted'"
        >
          {{ item.adoptionAvailable ? '입양 가능' : '마감' }}
        </span>
        <p class="mt-1 text-sm text-muted-foreground">
          {{ traits(item) }} ·
          {{ item.photoCount ? '사진 ' + item.photoCount + '장' : '예시 사진' }}
        </p>
      </div>
      <div class="ml-auto flex gap-2">
        <UiButton variant="outline" :disabled="busy" @click="edit(item)">수정</UiButton>
        <UiButton
          variant="ghost"
          class="text-destructive"
          :disabled="busy"
          @click="
            () => {
              removing = item
              message = ''
            }
          "
        >
          삭제
        </UiButton>
      </div>
    </article>
    <div v-if="pages > 1" class="flex items-center justify-center gap-4">
      <UiButton variant="outline" :disabled="busy || page === 1" @click="load(page - 1)">
        이전
      </UiButton>
      {{ page }} / {{ pages }}
      <UiButton variant="outline" :disabled="busy || page === pages" @click="load(page + 1)">
        다음
      </UiButton>
    </div>
    <UiDialog
      :open="open"
      @update:open="
        (v) => {
          if (!busy) open = v
        }
      "
    >
      <UiDialogContent
        class="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-2xl"
        :show-close-button="!busy"
      >
        <UiDialogHeader class="px-6 pt-6">
          <UiDialogTitle>{{ editing ? '동물 정보 수정' : '새 동물 등록' }}</UiDialogTitle>
          <UiDialogDescription>이름과 종류를 확인하고 사진을 추가하세요.</UiDialogDescription>
        </UiDialogHeader>
        <div class="overflow-y-auto overscroll-contain p-6 pt-4">
          <AnimalRegistration v-if="open" :animal="editing" @saved="saved" @busy="busy = $event" />
        </div>
      </UiDialogContent>
    </UiDialog>
    <UiDialog
      :open="!!removing"
      @update:open="
        (v) => {
          if (!v && !busy) removing = undefined
        }
      "
    >
      <UiDialogContent>
        <UiDialogHeader>
          <UiDialogTitle>{{ removing?.name }} 삭제</UiDialogTitle>
          <UiDialogDescription>
            목록에서 사라지며 이전 신청 및 상담 기록은 유지됩니다.
          </UiDialogDescription>
        </UiDialogHeader>
        <div class="flex justify-end gap-2">
          <UiButton variant="outline" :disabled="busy" @click="removing = undefined">취소</UiButton>
          <UiButton variant="destructive" :disabled="busy" @click="remove">삭제하기</UiButton>
        </div>
      </UiDialogContent>
    </UiDialog>
  </section>
</template>
