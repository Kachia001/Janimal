import { HttpException, Logger } from '@nestjs/common'
import { AppError, InvalidInputError, type ErrorCode } from './app-error'

const errors = {
  BAD_REQUEST: [400, '잘못된 요청입니다.'],
  VALIDATION_FAILED: [400, '입력값을 확인해 주세요.'],
  UNAUTHENTICATED: [401, '로그인이 필요합니다.'],
  FORBIDDEN: [403, '접근 권한이 없습니다.'],
  NOT_FOUND: [404, '요청한 대상을 찾을 수 없습니다.'],
  CONFLICT: [409, '현재 상태에서는 처리할 수 없습니다.'],
  DUPLICATE_ADOPTION: [409, '이미 입양 신청을 접수한 동물입니다.'],
  INVALID_SIGNUP_CODE: [400, '이메일 인증 코드가 올바르지 않거나 만료되었습니다.'],
  PAYLOAD_TOO_LARGE: [413, '허용된 업로드 크기를 초과했습니다.'],
  TOO_MANY_REQUESTS: [429, '잠시 후 다시 시도해 주세요.'],
  OPERATION_TIMEOUT: [503, '작업 제한 시간을 초과했습니다.'],
  DEPENDENCY_UNAVAILABLE: [503, '필수 서비스에 연결할 수 없습니다.'],
  UPSTREAM_TIMEOUT: [504, '외부 서비스 응답 시간이 초과됐습니다.'],
  INTERNAL_ERROR: [500, '서버에서 오류가 발생했습니다.'],
} satisfies Record<ErrorCode, [number, string]>

const httpCodes: Record<number, ErrorCode> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'TOO_MANY_REQUESTS',
}

const logger = new Logger('ApiError')

export function errorResponse(error: unknown, requestId: string) {
  const httpStatus = error instanceof HttpException ? error.getStatus() : undefined
  let code: ErrorCode = 'INTERNAL_ERROR'
  if (error instanceof AppError && Object.hasOwn(errors, error.code)) {
    code = error.code
  } else if (httpStatus) {
    code = httpCodes[httpStatus] ?? (httpStatus < 500 ? 'BAD_REQUEST' : 'INTERNAL_ERROR')
  }
  const [defaultStatus, message] = errors[code]
  const status = httpStatus ?? defaultStatus
  if (status >= 500) {
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error
    logger.error({
      requestId,
      code,
      cause: cause instanceof Error ? cause.constructor.name : 'unknown',
    })
  }
  const details = error instanceof InvalidInputError ? error.details : undefined
  return { status, body: { code, message, requestId, details } }
}
