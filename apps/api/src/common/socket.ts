import { randomUUID } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import {
  applyDecorators,
  Catch,
  UseFilters,
  UseGuards,
  UseInterceptors,
  UsePipes,
  type ArgumentsHost,
  type WsExceptionFilter,
} from '@nestjs/common'
import { WebSocketGateway } from '@nestjs/websockets'
import type { Socket } from 'socket.io'
import { AccessGuard } from './access.guard'
import { errorResponse } from './errors/error-response'
import { OperationInterceptor } from './operation.interceptor'
import { validation } from './validation'
import { webOrigins } from './web-origins'

@Catch()
class SocketErrorFilter implements WsExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const socket = host.switchToWs().getClient<Socket>()
    if (socket.disconnected) return
    const ack = host.getArgByIndex(2)
    const { body } = errorResponse(error, randomUUID())
    if (typeof ack === 'function') ack(body)
    else socket.emit('exception', body)
  }
}

// All gateways on this path must share the same origin callback.
const gateway = WebSocketGateway({
  path: '/socket.io',
  transports: ['websocket'],
  allowRequest(
    request: IncomingMessage,
    callback: (error: string | null, allowed: boolean) => void,
  ) {
    const { origin } = request.headers
    callback(null, origin === undefined || webOrigins.includes(origin))
  },
})

export const ApiGateway = () =>
  applyDecorators(
    gateway,
    UseGuards(AccessGuard),
    UsePipes(validation),
    UseInterceptors(OperationInterceptor),
    UseFilters(SocketErrorFilter),
  )
