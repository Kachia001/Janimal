import { sql } from 'drizzle-orm'
import {
  index,
  integer,
  jsonb,
  pgSchema,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

export const animalProtect = pgSchema('animal_protect')

export const userRole = animalProtect.enum('user_role', ['USER', 'ADMIN', 'SUPER_ADMIN'])
export const animalSex = animalProtect.enum('animal_sex', ['MALE', 'FEMALE', 'UNKNOWN'])

export const users = animalProtect.table('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 254 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  displayName: varchar('display_name', { length: 50 }),
  suspendedAt: timestamp('suspended_at', { withTimezone: true }),
  withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
  resetHash: text('reset_hash').unique(),
  resetExpiresAt: timestamp('reset_expires_at', { withTimezone: true }),
  role: userRole('role').notNull().default('USER'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const signupCodes = animalProtect.table('signup_codes', {
  emailHash: text('email_hash').primaryKey(),
  codeHash: text('code_hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
})

export const sessions = animalProtect.table(
  'sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    index('sessions_user_idx').on(table.userId),
    index('sessions_expiry_idx').on(table.expiresAt),
  ],
)

export const animals = animalProtect.table('animals', {
  id: uuid('id').primaryKey(),
  name: varchar('name', { length: 80 }).notNull(),
  species: varchar('species', { length: 50 }).notNull(),
  breed: varchar('breed', { length: 80 }),
  sex: animalSex('sex').notNull().default('UNKNOWN'),
  ageMonths: integer('age_months'),
  description: text('description'),
  photos: jsonb('photos').$type<string[]>(),
  imageName: text('image_name'),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdBy: uuid('created_by')
    .notNull()
    .references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const requestType = animalProtect.enum('request_type', ['INQUIRY', 'ADOPTION'])
export const requestStatus = animalProtect.enum('request_status', [
  'PENDING',
  'ANSWERED',
  'APPROVED',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
  'CLOSED',
])

// Each edit creates a new version so previous conversations keep their greeting.
export const chatGreetings = animalProtect.table('chat_greetings', {
  id: serial('id').primaryKey(),
  message: varchar('message', { length: 500 }).notNull(),
})

export const animalRequests = animalProtect.table(
  'animal_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    animalId: uuid('animal_id')
      .notNull()
      .references(() => animals.id),
    applicantId: uuid('applicant_id')
      .notNull()
      .references(() => users.id),
    type: requestType('type').notNull(),
    greetingId: integer('greeting_id').references(() => chatGreetings.id),
    stage: text('stage').$type<'REVIEW' | 'VISIT'>(),
    visitAt: timestamp('visit_at', { withTimezone: true }),
    memo: text('memo'),
    message: text('message').notNull(),
    status: requestStatus('status').notNull().default('PENDING'),
    reply: text('reply'),
    handledBy: uuid('handled_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [
    index('requests_applicant_idx').on(table.applicantId, table.createdAt),
    index('requests_inbox_idx').on(table.status, table.createdAt),
    index('requests_animal_idx').on(table.animalId, table.type, table.status),
    uniqueIndex('pending_adoption_per_applicant')
      .on(table.animalId, table.applicantId)
      .where(sql`${table.type} = 'ADOPTION' and ${table.status} = 'PENDING'`),
    // PostgreSQL cannot reference a newly added enum label until the migration commits.
    uniqueIndex('accepted_adoption_per_animal')
      .on(table.animalId)
      .where(
        sql`${table.type} = 'ADOPTION' and ${table.status} not in ('PENDING','REJECTED','CANCELLED','CLOSED','ANSWERED')`,
      ),
  ],
)

export const requestEvents = animalProtect.table(
  'request_events',
  {
    id: serial('id').primaryKey(),
    requestId: uuid('request_id')
      .notNull()
      .references(() => animalRequests.id),
    status: requestStatus('status').notNull(),
    stage: text('stage').$type<'REVIEW' | 'VISIT'>(),
    visitAt: timestamp('visit_at', { withTimezone: true }),
    actorId: uuid('actor_id').references(() => users.id),
    reply: text('reply'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (table) => [
    index('request_timeline').on(table.requestId, table.id),
    uniqueIndex('request_event_once')
      .on(table.requestId, table.status)
      .where(sql`${table.stage} is null`),
  ],
)

export const chatMessages = animalProtect.table(
  'chat_messages',
  {
    id: serial('id').primaryKey(),
    requestId: uuid('request_id')
      .notNull()
      .references(() => animalRequests.id),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id),
    clientId: uuid('client_id'),
    message: text('message').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (table) => [
    index('chat_messages_order').on(table.requestId, table.id),
    uniqueIndex('chat_sender_retry').on(table.requestId, table.senderId, table.clientId),
  ],
)

export const favorites = animalProtect.table(
  'favorites',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    animalId: uuid('animal_id')
      .notNull()
      .references(() => animals.id, { onDelete: 'cascade' }),
  },
  (t) => [uniqueIndex('favorite_member_animal').on(t.userId, t.animalId)],
)
