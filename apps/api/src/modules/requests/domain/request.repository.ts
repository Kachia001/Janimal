export const REQUEST_REPOSITORY = Symbol('RequestRepository')

export const requestTypes = ['INQUIRY', 'ADOPTION'] as const
export const decisions = ['ANSWERED', 'APPROVED', 'REJECTED', 'COMPLETED'] as const
export const statuses = ['PENDING', ...decisions, 'CANCELLED', 'CLOSED'] as const

export interface Submission {
  type: (typeof requestTypes)[number]
  message: string
}

export interface Decision {
  status: (typeof decisions)[number] | 'CANCELLED'
  reply?: string
}

export interface RequestFilter {
  type?: Submission['type']
  status?: (typeof statuses)[number]
  animalId?: string
  q?: string
  applicantId?: string
}

export interface RequestRecord extends Submission {
  id: string
  animalId: string
  applicantId: string
  status: (typeof statuses)[number]
  reply: string | null
  createdAt: Date
  resolvedAt: Date | null
}

export interface RequestView extends RequestRecord {
  animalName: string
  species: string
  applicantEmail: string
}

export interface RequestRepository {
  submit(
    input: Submission & { animalId: string; applicantId: string },
    signal: AbortSignal,
  ): Promise<RequestRecord>
  list(
    filter: RequestFilter,
    offset: number,
    size: number,
    signal: AbortSignal,
  ): Promise<{ items: RequestView[]; total: number }>
  find(
    id: string,
    applicantId: string | undefined,
    signal: AbortSignal,
  ): Promise<RequestView | undefined>
  resolve(
    request: RequestRecord,
    resolution: Decision,
    handledBy: string | null,
    signal: AbortSignal,
  ): Promise<RequestRecord>
}
