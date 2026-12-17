import { defineConfig } from 'drizzle-kit'

const url = process.env.MIGRATION_DATABASE_URL?.trim()

if (process.argv.includes('migrate') && !url) {
  throw new Error('Set MIGRATION_DATABASE_URL before applying migrations.')
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema.ts',
  out: './drizzle',
  schemaFilter: ['animal_protect'],
  dbCredentials: url ? { url } : undefined,
})
