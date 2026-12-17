import { argon2, randomBytes, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { readSecret } from '../../../common/environment'
import { InfrastructureError } from '../../../common/errors/app-error'

const deriveKey = promisify(argon2)
const settings = { memory: 65536, passes: 3, parallelism: 1, tagLength: 32 }
const prefix = `$argon2id$v=19$m=${settings.memory},t=${settings.passes},p=${settings.parallelism}`

function encode(value: Buffer) {
  return value.toString('base64').replace(/=+$/, '')
}

async function derive(password: string, salt: Buffer) {
  const pepper = readSecret('PASSWORD_PEPPER')
  if (!pepper || !/^[a-f0-9]{64}$/i.test(pepper)) {
    throw new InfrastructureError('DEPENDENCY_UNAVAILABLE')
  }
  return deriveKey('argon2id', {
    ...settings,
    message: password,
    nonce: salt,
    secret: Buffer.from(pepper, 'hex'),
  })
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const hash = await derive(password, salt)
  return [prefix, encode(salt), encode(hash)].join('$')
}

export async function verifyPassword(password: string, encoded?: string) {
  // Do the same expensive derivation for unknown accounts.
  const [salt, hash] = encoded?.startsWith(prefix + '$')
    ? encoded.slice(prefix.length + 1).split('$')
    : []
  const expected = hash ? Buffer.from(hash, 'base64') : Buffer.alloc(0)
  const actual = await derive(password, salt ? Buffer.from(salt, 'base64') : randomBytes(16))
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}
