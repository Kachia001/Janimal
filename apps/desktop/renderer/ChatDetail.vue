<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { ChatRoom } from '~/services/center'
import InquiryChat from '~/components/InquiryChat.vue'
import { desk, run, feedback } from './workspace'

const room = ref<ChatRoom>()
const error = ref('')
let revision = 0
async function refresh() {
  const current = ++revision
  try {
    const result = await run('room')
    if (current !== revision) return
    room.value = result
    error.value = result ? '' : '열 수 없는 대화입니다.'
    if (result) document.title = result.animalName + ' · ' + result.contact + ' | 포근'
  } catch (e) {
    if (current === revision) error.value = feedback(e)
  }
}
onMounted(refresh)
onBeforeUnmount(desk.onRefresh(refresh))
</script>
<template>
  <main class="flex h-dvh flex-col">
    <div v-if="error" role="alert" class="notice">
      {{ error }}
      <button class="underline" @click="refresh">다시 시도</button>
    </div>
    <InquiryChat v-if="room" class="flex-1" :room="room" staff standalone @refresh="refresh" />
    <p v-else-if="!error" class="m-auto text-muted-foreground">대화를 불러오고 있어요.</p>
  </main>
</template>
