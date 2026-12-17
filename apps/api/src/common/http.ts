import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Catch, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common'
import { HttpAdapterHost } from '@nestjs/core'
import { errorResponse } from './errors/error-response'

const logger = new Logger('HTTP')

export function requestLog(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const requestId = randomUUID()
  const started = Date.now()
  res.setHeader('X-Request-Id', requestId)
  res.once('close', () => {
    logger.log({
      requestId,
      method: req.method,
      status: res.writableFinished ? res.statusCode : 'disconnected',
      durationMs: Date.now() - started,
    })
  })
  next()
}

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  constructor(private readonly adapter: HttpAdapterHost) {}

  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<ServerResponse>()
    if (response.destroyed || response.writableEnded) return
    if (response.headersSent) {
      response.end()
      return
    }
    const requestId = String(response.getHeader('X-Request-Id') ?? randomUUID())
    const { status, body } = errorResponse(error, requestId)
    this.adapter.httpAdapter.reply(response, body, status)
  }
}
