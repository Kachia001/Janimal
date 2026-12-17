import { Injectable, Logger } from '@nestjs/common'
import type { PageQuery } from '../../../common/pagination'
import type { Socket } from 'socket.io'
import { SessionResolver, type Principal } from '../../../common/access.guard'
import { ChatRepository } from '../infrastructure/chat.repository'

@Injectable()
export class ChatHub {
  private readonly staffInboxes = new Set<Socket>()
  private readonly subscriptions = new Map<Socket, string>()
  private readonly inboxes = new Map<string, Set<Socket>>()
  constructor(
    private readonly sessions: SessionResolver,
    private readonly chats: ChatRepository,
  ) {}

  async join(socket: Socket, id: string, actor: Principal, signal: AbortSignal) {
    await this.chats.check(id, actor, signal)
    const requestId = id.toLowerCase()
    if (socket.connected) this.subscriptions.set(socket, requestId)
    return { requestId }
  }

  leave(socket: Socket) {
    this.subscriptions.delete(socket)
  }

  watchStaff(socket: Socket) {
    if (!socket.connected || this.staffInboxes.has(socket)) return
    this.staffInboxes.add(socket)
    socket.once('disconnect', () => this.staffInboxes.delete(socket))
  }

  staffChanged() {
    for (const socket of this.staffInboxes) void this.notifyStaff(socket)
  }

  private async notifyStaff(socket: Socket) {
    try {
      const actor = await this.sessions.resolve(socket.handshake.auth.token)
      if (!actor || actor.role === 'USER') this.staffInboxes.delete(socket)
      else if (socket.connected) socket.emit('chat:rooms-changed')
    } catch {
      Logger.debug('Staff inbox unavailable', 'ChatHub')
    }
  }

  watchInbox(socket: Socket, actor: Principal) {
    if (!socket.connected) return
    const sockets = this.inboxes.get(actor.id) ?? new Set<Socket>()
    if (sockets.has(socket)) return
    sockets.add(socket)
    this.inboxes.set(actor.id, sockets)
    socket.once('disconnect', () => {
      sockets.delete(socket)
      if (!sockets.size) this.inboxes.delete(actor.id)
    })
  }

  inboxChanged(memberId: string) {
    for (const socket of this.inboxes.get(memberId) ?? []) {
      void this.notifyInbox(socket, memberId)
    }
  }

  private async notifyInbox(socket: Socket, memberId: string) {
    try {
      const actor = await this.sessions.resolve(socket.handshake.auth.token)
      if (socket.connected && actor?.id === memberId) socket.emit('chat:unread-changed')
    } catch {
      Logger.debug('Chat inbox notification unavailable', 'ChatHub')
    }
  }

  publish(id: string, event: string, data: unknown) {
    if (event !== 'chat:read') this.staffChanged()
    for (const [socket, room] of this.subscriptions) {
      if (room === id) void this.deliver(socket, id, event, data)
    }
  }

  private async deliver(socket: Socket, id: string, event: string, data: unknown) {
    try {
      const actor = await this.sessions.resolve(socket.handshake.auth.token)
      if (!actor) {
        this.leave(socket)
        return
      }
      await this.chats.check(id, actor, AbortSignal.timeout(5000))
      if (socket.connected && this.subscriptions.get(socket) === id) socket.emit(event, data)
    } catch {
      if (this.subscriptions.get(socket) === id) this.leave(socket)
      Logger.debug('Chat subscription no longer available', 'ChatHub')
    }
  }
}

@Injectable()
export class ChatService {
  constructor(
    private readonly chats: ChatRepository,
    private readonly hub: ChatHub,
  ) {}
  greeting(signal: AbortSignal) {
    return this.chats.greeting(signal)
  }
  saveGreeting(message: string, signal: AbortSignal) {
    return this.chats.saveGreeting(message, signal)
  }
  unread(actor: Principal, signal: AbortSignal) {
    return this.chats.unread(actor, signal)
  }
  list(actor: Principal, staff: boolean, page: PageQuery, signal: AbortSignal) {
    return this.chats.list(actor, staff, page, signal)
  }
  async start(
    animalId: string,
    actor: Principal,
    input: { message: string; clientId: string; greetingId?: number },
    signal: AbortSignal,
  ) {
    const { message, created } = await this.chats.start(animalId, actor, input, signal)
    if (created) this.hub.publish(message.requestId, 'chat:message', message)
    return message
  }
  async close(id: string, actor: Principal, signal: AbortSignal) {
    const recipient = await this.chats.close(id, actor, signal)
    this.hub.publish(id.toLowerCase(), 'chat:closed', {})
    this.hub.inboxChanged(recipient)
    return { closed: true }
  }
  history(
    id: string,
    actor: Principal,
    after: number,
    size: number,
    signal: AbortSignal,
    before?: number,
  ) {
    return this.chats.history(id, actor, after, size, signal, before)
  }
  async send(
    id: string,
    actor: Principal,
    input: { message: string; clientId?: string },
    signal: AbortSignal,
  ) {
    const { message, created, recipientId } = await this.chats.send(id, actor, input, signal)
    if (created) this.hub.publish(message.requestId, 'chat:message', message)
    if (recipientId) this.hub.inboxChanged(recipientId)
    return message
  }
  async read(id: string, actor: Principal, throughId: number, signal: AbortSignal) {
    const result = await this.chats.read(id, actor, throughId, signal)
    if (result.count) {
      this.hub.publish(id.toLowerCase(), 'chat:read', result)
      if (actor.role === 'USER') this.hub.inboxChanged(actor.id)
    }
    return result
  }
}
