import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'
import type { ServerResponse } from 'node:http'
import {
  createParamDecorator,
  Injectable,
  SetMetadata,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { Observable, map } from 'rxjs'
import type { Socket } from 'socket.io'
import { ApplicationError } from './errors/app-error'

const raw = Symbol('raw')
export const RawResponse = () => SetMetadata(raw, true)
const signals = new AsyncLocalStorage<AbortSignal>()

class ClientDisconnected extends Error {
  readonly code = 'CLIENT_DISCONNECTED'
}

export const RequestSignal = createParamDecorator(() => {
  const signal = signals.getStore()
  if (!signal) throw new Error('Missing OperationInterceptor')
  return signal
})

@Injectable()
export class OperationInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const socket = context.getType() === 'ws' ? context.switchToWs().getClient<Socket>() : undefined
    const res = socket ? undefined : context.switchToHttp().getResponse<ServerResponse>()
    const requestId = String(res?.getHeader('X-Request-Id') ?? randomUUID())
    const passthrough = this.reflector.get<boolean>(raw, context.getHandler())
    const timeout = Number(process.env.OPERATION_TIMEOUT_MS ?? 10000)
    const timeoutMs =
      Number.isInteger(timeout) && timeout > 0 && timeout <= 2147483647 ? timeout : 10000

    return new Observable((subscriber) => {
      const controller = new AbortController()
      const abort = (reason: Error) => {
        controller.abort(reason)
        subscriber.error(reason)
      }
      const disconnect = () => {
        if (!res?.writableFinished) abort(new ClientDisconnected())
      }
      if (res?.destroyed || socket?.disconnected) return disconnect()

      const timer = setTimeout(() => abort(new ApplicationError('OPERATION_TIMEOUT')), timeoutMs)
      res?.once('close', disconnect)
      socket?.once('disconnect', disconnect)

      // A socket may have multiple concurrent messages. Never store the signal on the socket.
      let settled = false
      const subscription = signals.run(controller.signal, () =>
        next.handle().subscribe({
          next: (value) => subscriber.next(value),
          error: (error) => {
            settled = true
            subscriber.error(error)
          },
          complete: () => {
            settled = true
            subscriber.complete()
          },
        }),
      )
      return () => {
        clearTimeout(timer)
        res?.off('close', disconnect)
        socket?.off('disconnect', disconnect)
        // Socket.IO can unsubscribe before our disconnect listener runs.
        if (!settled && !controller.signal.aborted) controller.abort(new ClientDisconnected())
        subscription.unsubscribe()
      }
    }).pipe(map((data) => (passthrough ? data : { data, requestId })))
  }
}
