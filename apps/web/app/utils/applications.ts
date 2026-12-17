import type { Application } from '~/services/center'

export const ACTIVE_CHAT_STATUSES: readonly Application['status'][] = ['PENDING', 'ANSWERED']
export const ACTIVE_ADOPTION_STATUSES: readonly Application['status'][] = ['PENDING', 'APPROVED']

export const APPLICATION_LABELS = {
  PENDING: '검토 대기',
  APPROVED: '입양 승인',
  REJECTED: '반려',
  COMPLETED: '입양 완료',
  CANCELLED: '접수 취소',
  CLOSED: '마감',
  ANSWERED: '답변 완료',
}

export function progressLabel(item: Pick<Application, 'stage' | 'status'>) {
  return item.stage === 'VISIT'
    ? '방문 예약'
    : item.stage === 'REVIEW'
      ? '서류 검토'
      : APPLICATION_LABELS[item.status]
}
