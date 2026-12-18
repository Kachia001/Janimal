export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'DUPLICATE_ADOPTION'
  | 'INVALID_SIGNUP_CODE'
  | 'PAYLOAD_TOO_LARGE'
  | 'TOO_MANY_REQUESTS'
  | 'OPERATION_TIMEOUT'
  | 'DEPENDENCY_UNAVAILABLE'
  | 'UPSTREAM_TIMEOUT'
  | 'INTERNAL_ERROR'

export interface FieldIssue {
  field: string
  rules: string[]
}

export abstract class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    options?: ErrorOptions,
  ) {
    super(code, options)
    this.name = new.target.name
  }
}

export class DomainError extends AppError {}
export class ApplicationError extends AppError {}
export class InfrastructureError extends AppError {}

export class InvalidInputError extends ApplicationError {
  constructor(readonly details: FieldIssue[]) {
    super('VALIDATION_FAILED')
  }
}
