<script setup lang="ts">
import { ref, useId } from 'vue'
import { Eye, EyeOff } from '@lucide/vue'
defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{ name: string; label: string; error?: string; hint?: string; type?: string }>(),
  { type: 'text', hint: '', error: '' },
)
const id = useId()
const visible = ref(false)
</script>

<template>
  <div class="field gap-1.5">
    <label :for="id">{{ label }}</label>
    <div class="relative">
      <UiTextarea
        v-if="props.type === 'textarea'"
        :id="id"
        :name="name"
        :aria-describedby="id + '-hint'"
        :aria-invalid="!!error"
        v-bind="$attrs"
        class="resize-none"
      />
      <UiInput
        v-else
        :id="id"
        :name="name"
        :type="visible ? 'text' : type"
        :aria-describedby="id + '-hint'"
        :aria-invalid="!!error"
        v-bind="$attrs"
        :class="type === 'password' ? 'pr-12!' : ''"
      />
      <button
        v-if="type === 'password'"
        type="button"
        class="absolute inset-y-0 right-1 grid w-10 place-items-center text-muted-foreground hover:text-foreground"
        :aria-label="visible ? '비밀번호 숨기기' : '비밀번호 보기'"
        :aria-pressed="visible"
        @mousedown.prevent
        @click="visible = !visible"
      >
        <component :is="visible ? EyeOff : Eye" class="size-[18px]" />
      </button>
    </div>
    <p
      :id="id + '-hint'"
      aria-live="polite"
      class="min-h-5 text-[13px] leading-5 font-normal"
      :class="error ? 'text-destructive' : 'text-muted-foreground'"
    >
      {{ error || hint }}
    </p>
  </div>
</template>
