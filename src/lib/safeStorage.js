const SENSITIVE = /password|token|secret|key|session/i

function available() {
  try {
    const k = '__attendex_probe__'
    localStorage.setItem(k, '1')
    localStorage.removeItem(k)
    return true
  } catch {
    return false
  }
}

let canUse = available()
const memory = new Map()

/** localStorage wrapper that never throws (private mode, quota exceeded, disabled storage). */
export const safeStorage = {
  isPersistent: () => canUse,
  get(key) {
    if (!canUse) return memory.get(key) ?? null
    try {
      return localStorage.getItem(key)
    } catch {
      canUse = false
      return memory.get(key) ?? null
    }
  },
  set(key, value) {
    const s = String(value)
    memory.set(key, s)
    if (!canUse) return false
    try {
      localStorage.setItem(key, s)
      return true
    } catch {
      canUse = false
      return false
    }
  },
  remove(key) {
    memory.delete(key)
    if (!canUse) return
    try {
      localStorage.removeItem(key)
    } catch {
      canUse = false
    }
  },
  clearNamespace(prefix) {
    for (const k of memory.keys()) if (k.startsWith(prefix)) memory.delete(k)
    if (!canUse) return
    try {
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith(prefix)) localStorage.removeItem(k)
      }
    } catch {
      canUse = false
    }
  },
}

/** Returns a copy of an object with sensitive keys redacted before logging/export. */
export function redact(value, depth = 0) {
  if (depth > 4 || value == null) return value
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => redact(v, depth + 1))
  if (typeof value !== 'object') return value
  const out = {}
  for (const [k, v] of Object.entries(value)) {
    out[k] = SENSITIVE.test(k) ? '[REDACTED]' : redact(v, depth + 1)
  }
  return out
}
