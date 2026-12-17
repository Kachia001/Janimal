import {
  inject,
  onMounted,
  provide,
  shallowRef,
  watch,
  type InjectionKey,
  type ShallowRef,
} from 'vue'
import { usePreferredReducedMotion } from '@vueuse/core'
import Lenis from 'lenis'

const wheelPositionKey: InjectionKey<ShallowRef<number | null>> = Symbol('wheelPosition')

export function useWheelFrame(callback: (position: number) => void) {
  const position = inject(wheelPositionKey)
  if (!position) return
  watch(
    position,
    (y) => {
      if (y !== null) callback(y)
    },
    { flush: 'sync', immediate: true },
  )
}

export function useSmoothScroll() {
  const site = useSiteStore()
  const route = useRoute()
  const motion = usePreferredReducedMotion()
  const position = shallowRef<number | null>(null)
  provide(wheelPositionKey, position)

  onMounted(() => {
    // Leave touch momentum and all scrolling inside dialogs to the browser.
    watch(
      () => !site.panel && motion.value !== 'reduce',
      (enabled, _, onCleanup) => {
        if (!enabled) return
        const scroll = new Lenis({
          duration: 0.32,
          easing: (t) => 1 - (1 - t) ** 2,
          syncTouch: false,
          allowNestedScroll: true,
          stopInertiaOnNavigate: true,
        })

        // Lenis autoRaf assumes 16.7 ms on wake-up. Start from the display clock
        // instead, and only schedule frames while wheel inertia is active.
        let frame: number | undefined
        function tick(time: number) {
          // Avoid jumping a long distance after a blocked frame or background tab.
          if (scroll.time && time - scroll.time > 34) scroll.time = time - 34
          scroll.raf(time)
          if (scroll.isScrolling === 'smooth') {
            position.value = scroll.actualScroll
            frame = requestAnimationFrame(tick)
          } else {
            position.value = null
            frame = undefined
          }
        }
        scroll.on('virtual-scroll', ({ event }) => {
          if (event.type !== 'wheel' || frame !== undefined) return
          position.value = scroll.actualScroll
          scroll.time = 0
          frame = requestAnimationFrame(tick)
        })
        const stop = watch(
          () => route.fullPath,
          () => scroll.reset(),
        )
        onCleanup(() => {
          if (frame !== undefined) cancelAnimationFrame(frame)
          position.value = null
          stop()
          scroll.destroy()
        })
      },
      { immediate: true },
    )
  })
}
