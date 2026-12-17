import {
  Injectable,
  Optional,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common'
import type { IncomingMessage } from 'node:http'
import { Reflector } from '@nestjs/core'
import { ApplicationError } from './errors/app-error'

export type Role = 'USER' | 'ADMIN' | 'SUPER_ADMIN'
export interface Principal {
  id: string
  role: Role
}

export abstract class SessionResolver {
  abstract resolve(token: string): Promise<Principal | undefined>
}

export type AuthenticatedRequest = IncomingMessage & { user: Principal }

const access = Symbol('access')
export const Public = () => SetMetadata(access, 'public')
export const Roles = (...roles: [Role, ...Role[]]) => SetMetadata(access, roles)

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional() private readonly sessions?: SessionResolver,
  ) {}

  async canActivate(context: ExecutionContext) {
    const policy = this.reflector.getAllAndOverride<'public' | Role[]>(access, [
      context.getHandler(),
      context.getClass(),
    ])
    if (policy === 'public') return true

    let user: Principal | undefined
    if (context.getType() === 'ws') {
      const socket = context.switchToWs().getClient()
      const token = socket.handshake.auth?.token
      if (typeof token === 'string' && /^[\w-]{43}$/.test(token) && this.sessions) {
        user = await this.sessions.resolve(token)
      }
      socket.data.user = user
    } else {
      const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
      const authorization = request.headers.authorization
      if (authorization !== undefined) {
        const token = /^Bearer ([a-z0-9_-]{43})$/i.exec(authorization)?.[1]
        if (!token || !this.sessions) throw new ApplicationError('UNAUTHENTICATED')
        user = await this.sessions.resolve(token)
        if (user) request.user = user
      } else {
        user = request.user
      }
    }
    if (!user?.id) throw new ApplicationError('UNAUTHENTICATED')
    if (policy && !policy.includes(user.role)) throw new ApplicationError('FORBIDDEN')
    return true
  }
}
