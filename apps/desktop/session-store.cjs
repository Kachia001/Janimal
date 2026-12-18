const { existsSync, readFileSync, writeFileSync, unlinkSync } = require('node:fs')
const { join } = require('node:path')

class EncryptedStore {
  constructor(directory, origin, storage, filename) {
    this.file = join(directory, filename)
    this.origin = origin
    this.storage = storage
  }

  get exists() {
    return existsSync(this.file)
  }

  clear() {
    if (this.exists) unlinkSync(this.file)
  }

  async write(data) {
    if (!(await this.storage.isAsyncEncryptionAvailable()))
      throw new Error('Encryption unavailable')
    const encrypted = await this.storage.encryptStringAsync(
      JSON.stringify({ origin: this.origin, ...data }),
    )
    writeFileSync(this.file, encrypted, { mode: 0o600 })
  }

  async load() {
    if (!this.exists) return null
    if (!(await this.storage.isAsyncEncryptionAvailable()))
      throw new Error('Encryption unavailable')
    const encrypted = readFileSync(this.file)
    try {
      const { result } = await this.storage.decryptStringAsync(encrypted)
      const record = JSON.parse(result)
      if (record.origin === this.origin && this.valid(record)) return record
    } catch {
      // A corrupt record or a different Windows profile requires a fresh login.
    }
    this.clear()
    return null
  }
}

class SessionStore extends EncryptedStore {
  constructor(directory, origin, storage) {
    super(directory, origin, storage, 'admin-session.bin')
  }

  save(token, expiresAt) {
    return this.write({ token, expiresAt })
  }

  valid({ token, expiresAt }) {
    return (
      typeof token === 'string' && /^[\w-]{43}$/.test(token) && Date.parse(expiresAt) > Date.now()
    )
  }
}

class CredentialStore extends EncryptedStore {
  constructor(directory, origin, storage) {
    super(directory, origin, storage, 'admin-credentials.bin')
  }

  save(email, password) {
    return this.write({ email, password })
  }

  valid({ email, password }) {
    return (
      typeof email === 'string' &&
      email.length > 0 &&
      email.length <= 254 &&
      (password === undefined ||
        (typeof password === 'string' && password.length > 0 && password.length <= 512))
    )
  }

  // Only the main process can use a stored password. Never send it to a window.
  async hint() {
    const record = await this.load()
    return record ? { email: record.email, hasPassword: !!record.password } : null
  }

  async passwordFor(email) {
    const record = await this.load()
    if (!record?.password || record.email !== email)
      throw new Error('저장된 비밀번호를 사용할 수 없습니다. 비밀번호를 입력해 주세요.')
    return record.password
  }

  async forget(keepEmail) {
    if (!keepEmail) return this.clear()
    const record = await this.load()
    if (record?.password) await this.save(record.email)
  }
}

module.exports = { SessionStore, CredentialStore }
