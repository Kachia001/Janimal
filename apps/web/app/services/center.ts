export interface Animal {
  id: string
  name: string
  species: string
  breed: string | null
  sex: 'MALE' | 'FEMALE' | 'UNKNOWN'
  ageMonths: number | null
  description: string | null
  imageUrl: string | null
  photoCount?: number
  adoptionAvailable?: boolean
  example?: boolean
}
export interface Member {
  displayName: string | null
  id: string
  email: string
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN'
}
export type RequestType = 'INQUIRY' | 'ADOPTION'
export interface ManagedMember extends Member {
  createdAt: string
  suspendedAt: string | null
}
export interface Dashboard {
  members: { total: number; suspended: number }
  animals: { total: number; available: number }
  requests: {
    byStatus: { type: RequestType; status: Application['status']; count: number }[]
  }
}
export type Decision = 'ANSWERED' | 'APPROVED' | 'REJECTED' | 'COMPLETED'
export interface Application {
  id: string
  animalId: string
  animalName: string
  applicantEmail: string
  stage?: 'REVIEW' | 'VISIT' | null
  visitAt?: string | null
  memo?: string | null
  type: RequestType
  status: Decision | 'PENDING' | 'CANCELLED' | 'CLOSED'
  message: string
  reply: string | null
  createdAt: string
}
export interface ChatGreeting {
  id: number
  message: string
}
export interface ChatRoom {
  applicantId?: string
  handler?: Pick<Member, 'displayName' | 'email'> | null
  canManage?: boolean
  greeting?: ChatGreeting
  id: string
  animalId: string
  animalName: string
  contact: string
  status: Application['status']
  lastMessage: string
  lastId: number
  updatedAt: string
  unread: number
  readThrough: number
}
export interface ChatMessage {
  requestId: string
  readAt: string | null
  id: number
  senderId: string
  message: string
  createdAt: string
}
export type Progress = Pick<Application, 'status' | 'reply' | 'createdAt' | 'stage' | 'visitAt'> & {
  id: number
  actorId?: string
}
export type Notice = Progress & {
  readAt: string | null
  requestId: string
  animalName: string
  type: RequestType
}
type Page<T> = { items: T[]; total: number; totalPages: number }
type Credentials = { email: string; password: string }
export type Registration = Pick<Animal, 'name' | 'species' | 'sex'> & {
  photos?: string[]
  breed?: string | null
  ageMonths?: number | null
  description?: string | null
}

async function call<T>(
  path: string,
  token?: string,
  body?: object,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = body ? 'POST' : 'GET',
) {
  const account = token && import.meta.client ? useAccountStore() : null
  const result = await $fetch<{ data: T }>('/api/' + path, {
    method,
    body,
    headers: token ? { Authorization: 'Bearer ' + token } : undefined,
    retry: 0,
    timeout: 11000,
    onResponseError({ response }) {
      if (
        account &&
        account.token === token &&
        response.status === 401 &&
        path !== 'auth/password' &&
        !(path === 'auth/me' && method === 'DELETE')
      )
        account.expire()
    },
  })
  return result.data
}
export function feedback(error: unknown) {
  const e = error as { data?: { code?: string; message?: string } }
  return e.data?.code && e.data.message
    ? e.data.message
    : '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.'
}
export const center = {
  dashboard: (token: string) => call<Dashboard>('admin/dashboard', token),
  members: (token: string, page: number, search: string) =>
    call<Page<ManagedMember>>(
      'admin/users?size=10&page=' + page + (search ? '&search=' + encodeURIComponent(search) : ''),
      token,
    ),
  suspend: (token: string, id: string, suspended: boolean) =>
    call<ManagedMember>('admin/users/' + id + '/suspension', token, { suspended }, 'PATCH'),
  setRole: (token: string, id: string, role: 'USER' | 'ADMIN') =>
    call<Member>('auth/users/' + id + '/role', token, { role }, 'PATCH'),
  animals: (page = 1) => call<Page<Animal>>('animals?available=true&size=100&page=' + page),
  animalsAdmin: (page: number, q: string, available: string) =>
    call<Page<Animal>>(
      'animals?size=12&page=' +
        page +
        (q ? '&q=' + encodeURIComponent(q) : '') +
        (available ? '&available=' + available : ''),
    ),
  register: (token: string, input: Registration) =>
    call<Pick<Animal, 'id' | 'imageUrl'> & { createdAt: string }>('animals', token, input),
  updateAnimal: (token: string, id: string, input: Registration) =>
    call<Animal>('animals/' + id, token, input, 'PATCH'),
  removeAnimal: (token: string, id: string) => call('animals/' + id, token, undefined, 'DELETE'),
  favoriteAnimals: (token: string, page: number) =>
    call<Page<Animal>>('favorites/animals?size=100&page=' + page, token),
  favorites: (token: string) => call<string[]>('favorites', token),
  favorite: (token: string, id: string, save: boolean) =>
    call('favorites/' + id, token, undefined, save ? 'POST' : 'DELETE'),
  forgot: (email: string) => call('auth/password/forgot', undefined, { email }),
  reset: (token: string, newPassword: string) =>
    call('auth/password/reset', undefined, { token, newPassword }),
  withdraw: (token: string, currentPassword: string) =>
    call('auth/me', token, { currentPassword }, 'DELETE'),
  notices: (token: string, page = 1, size = 10) =>
    call<Page<Notice> & { unread: number }>('notifications?page=' + page + '&size=' + size, token),
  readNotice: (token: string, id?: number) =>
    call('notifications/' + (id ? id + '/read' : 'read-all'), token, undefined, 'PATCH'),
  request: (token: string, id: string) =>
    call<Application>('requests/' + encodeURIComponent(id), token),
  history: (token: string, id: string) => call<Progress[]>('requests/' + id + '/history', token),
  memo: (token: string, id: string, memo: string) =>
    call('admin/requests/' + id + '/memo', token, { memo }, 'PATCH'),
  schedule: (
    token: string,
    id: string,
    stage: 'REVIEW' | 'VISIT',
    visitAt?: string,
    reply?: string,
  ) => call('admin/requests/' + id + '/schedule', token, { stage, visitAt, reply }, 'PATCH'),
  signupCode: (email: string) =>
    call<{ required: boolean }>('auth/signup/code', undefined, { email }),
  signup: (input: Credentials & { code?: string }) => call<Member>('auth/signup', undefined, input),
  login: (input: Credentials) =>
    call<{ accessToken: string; user: Member }>('auth/login', undefined, input),
  me: (token: string) => call<Member>('auth/me', token),
  rename: (token: string, displayName: string) =>
    call<Member>('auth/me', token, { displayName }, 'PATCH'),
  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    call('auth/password', token, { currentPassword, newPassword }, 'PATCH'),
  logout: (token: string) => call('auth/logout', token, {}),
  submit: (token: string, id: string, type: RequestType, message: string) =>
    call('animals/' + id + '/requests', token, { type, message }),
  pendingAdoption: (token: string, animalId: string) =>
    call<Page<Application>>(
      'requests?type=ADOPTION&status=PENDING&size=1&animalId=' + encodeURIComponent(animalId),
      token,
    ),
  applications: (token: string, staff: boolean, page: number, status = '', q = '') =>
    call<Page<Application>>(
      (staff ? 'admin/' : '') +
        'requests?type=ADOPTION&size=10&page=' +
        page +
        (status ? '&status=' + status : '') +
        (q ? '&q=' + encodeURIComponent(q) : ''),
      token,
    ),
  cancel: (token: string, id: string, reply?: string) =>
    call('requests/' + id + '/cancel', token, { reply }, 'PATCH'),
  decide: (token: string, id: string, status: Decision | 'CANCELLED', reply?: string) =>
    call('admin/requests/' + id, token, { status, reply }, 'PATCH'),
  animal: (id: string) => call<Animal>('animals/' + encodeURIComponent(id)),
  closeChat: (token: string, id: string) =>
    call('admin/chats/' + id + '/close', token, undefined, 'PATCH'),
  chats: (
    token: string,
    staff: boolean,
    page = 1,
    size = 30,
    filters: Record<string, string> = {},
  ) =>
    call<Page<ChatRoom>>(
      (staff ? 'admin/' : '') +
        'chats?size=' +
        size +
        '&page=' +
        page +
        '&' +
        new URLSearchParams(filters),
      token,
    ),
  unreadChats: (token: string) => call<{ unread: number }>('chats/unread', token),
  greeting: (token: string) => call<ChatGreeting>('chats/greeting', token),
  saveGreeting: (token: string, message: string) =>
    call<ChatGreeting>('admin/chats/greeting', token, { message }, 'PATCH'),
  startChat: (
    token: string,
    animalId: string,
    message: string,
    clientId: string,
    greetingId?: number,
  ) => call<ChatMessage>('animals/' + animalId + '/chat', token, { message, clientId, greetingId }),
  messages: (token: string, id: string, after: number, before?: number) =>
    call<{
      greeting: ChatGreeting | null
      items: ChatMessage[]
      nextAfter: number
      hasMore: boolean
    }>(
      'requests/' +
        id +
        '/messages?size=40&' +
        (before === undefined ? 'after=' + after : 'before=' + before),
      token,
    ),
  send: (token: string, id: string, message: string, clientId: string) =>
    call<ChatMessage>('requests/' + id + '/messages', token, { message, clientId }),
  read: (token: string, id: string, throughId: number) =>
    call('requests/' + id + '/messages/read', token, { throughId }, 'PATCH'),
}
