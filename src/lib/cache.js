import { safeStorage } from './safeStorage'

/** Bounded TTL cache with prefix invalidation. Client-side analogue of a read cache (no server/Redis required). */
export class TTLCache {
  constructor({ defaultTtlMs = 60_000, maxEntries = 100 } = {}) {
    this.defaultTtlMs = defaultTtlMs
    this.maxEntries = maxEntries
    this.store = new Map()
  }

  get(key) {
    const hit = this.store.get(key)
    if (!hit) return null
    if (hit.expiresAt <= Date.now()) {
      this.store.delete(key)
      return null
    }
    return hit.value
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldest = this.store.keys().next().value
      this.store.delete(oldest)
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs })
    return value
  }

  invalidate(key) {
    this.store.delete(key)
  }

  invalidatePrefix(prefix) {
    for (const k of this.store.keys()) if (k.startsWith(prefix)) this.store.delete(k)
  }

  clear() {
    this.store.clear()
  }
}

export const dataCache = new TTLCache({ defaultTtlMs: 60_000, maxEntries: 60 })

/** Versioned persisted cache for offline-friendly reads; falls back to memory when storage is unavailable. */
export const persisted = {
  key: (name) => `attendex.cache.v1.${name}`,
  read(name) {
    const raw = safeStorage.get(this.key(name))
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw)
      if (parsed.expiresAt <= Date.now()) return null
      return parsed.value
    } catch {
      return null
    }
  },
  write(name, value, ttlMs = 5 * 60_000) {
    safeStorage.set(this.key(name), JSON.stringify({ expiresAt: Date.now() + ttlMs, value }))
  },
  invalidate(name) {
    safeStorage.remove(this.key(name))
  },
}
