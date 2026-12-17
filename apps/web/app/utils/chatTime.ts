const TIME_FORMATTER = new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: '2-digit' })
const DATE_FORMATTER = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
})

export function chatDay(value: string) {
  return DATE_FORMATTER.format(new Date(value))
}
export function chatTime(value: string) {
  return TIME_FORMATTER.format(new Date(value))
}
export function chatPreviewTime(value: string) {
  const date = new Date(value)
  return date.toDateString() === new Date().toDateString()
    ? chatTime(value)
    : date.getMonth() + 1 + '월 ' + date.getDate() + '일'
}
