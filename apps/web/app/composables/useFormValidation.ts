import { shallowReactive, ref } from 'vue'

type Rule = (value: string, form: HTMLFormElement) => string
export const requiredText =
  (label: string): Rule =>
  (value) =>
    value.trim() ? '' : label
export const passwordRule: Rule = (value) =>
  !value
    ? '비밀번호를 입력해 주세요.'
    : Array.from(value).length < 12 || Array.from(value).length > 128
      ? '12~128자로 입력해 주세요.'
      : ''
export const emailRule: Rule = (value, form) => {
  const email = form.elements.namedItem('email') as HTMLInputElement
  return !value.trim()
    ? '이메일을 입력해 주세요.'
    : email.validity.typeMismatch || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim())
      ? '이메일 주소를 확인해 주세요.'
      : ''
}

// Read the current native values on blur and submit. Typing, including IME
// composition, stays local to the input instead of updating the dialog tree.
export function useFormValidation<K extends string>(rules: Record<K, Rule>) {
  const errors = shallowReactive<Record<string, string>>({})
  const error = ref('')
  function field(event: Event) {
    const el = event.target
    if (
      (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) &&
      el.form &&
      Object.hasOwn(rules, el.name)
    )
      return el
  }
  function blur(event: FocusEvent) {
    const el = field(event)
    if (!el || !el.form || el.disabled) return
    const key = el.name as K
    errors[key] = rules[key](el.value, el.form)
  }
  function edit(event: Event) {
    const el = field(event)
    if (!el) return
    const key = el.name as K
    if (errors[key]) delete errors[key]
    if (error.value) error.value = ''
  }
  function validate(event: SubmitEvent) {
    const form = event.currentTarget as HTMLFormElement
    const values = {} as Record<K, string>
    let first: HTMLElement | undefined
    error.value = ''
    for (const key of Object.keys(rules) as K[]) {
      const input = form.elements.namedItem(key) as HTMLInputElement | HTMLTextAreaElement
      values[key] = input.value
      errors[key] = rules[key](input.value, form)
      if (errors[key]) first ??= input
    }
    if (first) {
      first.focus()
      return null
    }
    return values
  }
  function reset() {
    error.value = ''
    for (const key of Object.keys(rules) as K[]) delete errors[key]
  }
  return { errors, error, validate, reset, events: { focusout: blur, input: edit } }
}
