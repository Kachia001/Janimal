// A dashboard may preserve the quotes or key copied from a .env line.
export function readSecret(name: 'DATABASE_URL' | 'PASSWORD_PEPPER') {
  const raw = process.env[name]?.trim()
  if (!raw) return undefined
  const prefix = name + '='
  const value = raw.startsWith(prefix) ? raw.slice(prefix.length).trim() : raw
  const quote = value[0]
  if ((quote === '"' || quote === "'") && value.endsWith(quote)) {
    return value.slice(1, -1).trim()
  }
  return value
}
