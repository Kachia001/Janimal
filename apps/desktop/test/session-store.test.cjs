const assert = require('node:assert/strict')
const { mkdtempSync, rmdirSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const { SessionStore, CredentialStore } = require('../session-store.cjs')

const token = 'a'.repeat(43)
const future = new Date(Date.now() + 60000).toISOString()

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'desktop-session-'))
  const storage = {
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: async (value) => Buffer.from(value),
    decryptStringAsync: async (bytes) => ({ result: bytes.toString() }),
  }
  const store = new SessionStore(dir, 'https://api.example.org', storage)
  const login = new CredentialStore(dir, store.origin, storage)
  t.after(() => {
    login.clear()
    store.clear()
    rmdirSync(dir)
  })
  return { dir, store, login, storage }
}

test('discard sessions from a different API before sending a token', async (t) => {
  const { dir, store, storage } = fixture(t)
  await store.save(token, future)
  const other = new SessionStore(dir, 'http://localhost:4000', storage)
  assert.equal(await other.load(), null)
  assert.equal(store.exists, false)
})

test('discard expired or corrupt login data', async (t) => {
  const { store } = fixture(t)
  await store.save(token, new Date(0).toISOString())
  assert.equal(await store.load(), null)
  assert.equal(store.exists, false)
  writeFileSync(store.file, 'broken')
  assert.equal(await store.load(), null)
  assert.equal(store.exists, false)
})

test('never write a session when encryption is unavailable', async (t) => {
  const { store, storage } = fixture(t)
  storage.isAsyncEncryptionAvailable = async () => false
  await assert.rejects(store.save(token, future), /Encryption unavailable/)
  assert.equal(store.exists, false)
})

test('use a remembered password only with its original email and API', async (t) => {
  const { dir, login, storage } = fixture(t)
  const email = 'admin@example.org'
  await login.save(email, 'first')
  await login.save(email, 'updated')
  assert.deepEqual(await login.hint(), { email, hasPassword: true })
  assert.equal(await login.passwordFor(email), 'updated')
  await assert.rejects(login.passwordFor('another@example.org'))
  const other = new CredentialStore(dir, 'https://other.example.org', storage)
  await assert.rejects(other.passwordFor(email))
  assert.equal(login.exists, false)
  storage.isAsyncEncryptionAvailable = async () => false
  await assert.rejects(login.save(email, 'private'), /Encryption unavailable/)
  assert.equal(login.exists, false)
})
