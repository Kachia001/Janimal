import {
  useIntersectionObserver,
  usePreferredReducedMotion,
  useTemplateRefsList,
  type MaybeElement,
} from '@vueuse/core'

export function useSlideIn() {
  const targets = useTemplateRefsList<MaybeElement>()
  const motion = usePreferredReducedMotion()
  const seen = new WeakSet<Element>()
  const waiting = new WeakSet<Element>()

  useIntersectionObserver(
    () => targets.value.slice(),
    (entries, observer) => {
      let order = 0
      for (const entry of entries) {
        const el = entry.target
        if (!entry.isIntersecting) {
          if (entry.boundingClientRect.top >= (entry.rootBounds?.bottom ?? window.innerHeight)) {
            waiting.add(el)
          }
          continue
        }
        observer.unobserve(el)
        if (seen.has(el)) continue
        seen.add(el)
        // Don't replay the first viewport on hydration or when filters reorder visible cards.
        if (!waiting.has(el) || motion.value === 'reduce' || el.matches(':focus-within')) continue
        el.animate?.(
          [
            { transform: 'translateY(36px)', opacity: 0.25 },
            { transform: 'translateY(0)', opacity: 1 },
          ],
          {
            duration: 480,
            delay: Math.min(order++, 3) * 48,
            easing: 'cubic-bezier(0.2, 0.8, 0.25, 1)',
            fill: 'backwards',
          },
        )
      }
    },
    // Start below the viewport so the 36px starting offset cannot flash in view.
    { rootMargin: '0px 0px 40px' },
  )
  return targets.value.set
}
