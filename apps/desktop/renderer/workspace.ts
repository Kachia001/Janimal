import { onBeforeUnmount, shallowReactive } from 'vue'
import type { Application, ChatRoom, Member, center as webCenter } from '~/services/center'

export type State = {
  kind: 'main' | 'chat' | 'application' | 'popup'
  id?: string
  server?: string
  user?: Member
  hasSession?: boolean
  live?: boolean
  preview?: { name: string; contact: string; message: string }
}
export type RoomPage = Awaited<ReturnType<typeof webCenter.chats>>
type ReadEvent = { readerId: string; throughId: number; readAt: string }
type EventHandler<T> = (callback: (value: T) => void) => () => void
type Operations = {
  init: State
  login: Member
  loginHint: { email: string; hasPassword: boolean } | null
  forgetLogin: void
  restore: Member | null
  logout: void
  open: void
  search: void
  dismiss: void
  view: void
  room: ChatRoom | undefined
  rooms: RoomPage
  application: Application
} & {
  [
    K in
      | 'applications'
      | 'messages'
      | 'read'
      | 'send'
      | 'closeChat'
      | 'schedule'
      | 'decide'
      | 'memo'
      | 'history'
  ]: Awaited<ReturnType<(typeof webCenter)[K]>>
}
type Calls = {
  [K in keyof Operations]: (...args: unknown[]) => Promise<{ data: Operations[K]; error?: string }>
}
type Bridge = Calls & {
  onInbox: EventHandler<{ live: boolean; first?: RoomPage; failed?: boolean }>
  onExpired: EventHandler<string>
  onRefresh: EventHandler<void>
  onConversation: EventHandler<ReadEvent | undefined>
  onApplicationsChanged: EventHandler<void>
  onSearch: EventHandler<string>
}

export const desk = (window as Window & typeof globalThis & { desk: Bridge }).desk
export async function run<K extends keyof Operations>(
  name: K,
  ...args: unknown[]
): Promise<Operations[K]> {
  const calls: Calls = desk
  const result = await calls[name](...args)
  if (result.error) throw new Error(result.error)
  return result.data
}

export const feedback = (e: unknown) => (e instanceof Error ? e.message : '다시 시도해 주세요.')
export const animalImage = (id: string) => 'animal://' + id + '/image'
export const state = shallowReactive<State>({ kind: 'main' })
export const useAccountStore = () => ({ member: state.user, token: '' })
export const useRequestContext = () => ({ initial: undefined, refresh: () => {} })
export function useChatEvents(
  _id: string,
  _token: string,
  events: { read: (data: ReadEvent) => void; sync: () => void; refresh: () => void },
) {
  onBeforeUnmount(
    desk.onConversation((data) => {
      if (data) events.read(data)
      else {
        events.sync()
        events.refresh()
      }
    }),
  )
}

// Shared components use the same method signatures as the web service. The
// main process supplies both the credential and each detail window's record ID.
export const center: Pick<
  typeof webCenter,
  | 'applications'
  | 'request'
  | 'history'
  | 'memo'
  | 'schedule'
  | 'decide'
  | 'messages'
  | 'read'
  | 'send'
  | 'closeChat'
> = {
  applications: (_token, _staff, page, status = '', q = '') => run('applications', page, status, q),
  request: () => run('application'),
  history: () => run('history'),
  memo: (_token, _id, memo) => run('memo', memo),
  schedule: (_token, _id, status, visit, reply) => run('schedule', status, reply, visit),
  decide: (_token, _id, status, reply) => run('decide', status, reply),
  messages: (_token, _id, after, before) => run('messages', after, before),
  read: (_token, _id, through) => run('read', through),
  send: (_token, _id, message, key) => run('send', message, key),
  closeChat: () => run('closeChat'),
}
