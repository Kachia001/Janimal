<script setup lang="ts">
import type { AccordionContentProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit } from '@vueuse/core'
import { cn } from 'cn'
import { AccordionContent } from 'reka-ui'

const props = defineProps<AccordionContentProps & { class?: HTMLAttributes['class'] }>()

const delegatedProps = reactiveOmit(props, 'class')
</script>

<template>
  <AccordionContent
    data-slot="accordion-content"
    v-bind="delegatedProps"
    class="grid grid-rows-[1fr] overflow-hidden text-sm"
  >
    <div class="min-h-0">
      <div :class="cn('pt-0 pb-4', props.class)">
        <slot />
      </div>
    </div>
  </AccordionContent>
</template>

<style>
/* Let the open row grow when chat messages arrive during the animation. */
@media (prefers-reduced-motion: no-preference) {
  [data-slot='accordion-content'][data-state='open'] {
    animation: panel-expand 320ms cubic-bezier(0.22, 0.75, 0.32, 1);
  }
  [data-slot='accordion-content'][data-state='closed'] {
    animation: panel-collapse 240ms ease-in-out;
  }
  @keyframes panel-expand {
    from {
      grid-template-rows: 0fr;
      opacity: 0;
    }
  }
  @keyframes panel-collapse {
    to {
      grid-template-rows: 0fr;
      opacity: 0;
    }
  }
}
</style>
