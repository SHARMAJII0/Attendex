import { logger } from './logger'

export class TimeoutError extends Error {
  constructor(label, ms) {
    super(`${label} timed out after ${ms}ms`)
    this.name = 'TimeoutError'
    this.code = 'TIMEOUT'
  }
}

export class CircuitOpenError extends Error {
  constructor() {
    super('Service temporarily unavailable. Please try again shortly.')
    this.name = 'CircuitOpenError'
    this.code = 'CIRCUIT_OPEN'
  }
}

/** Prevents requests from hanging indefinitely. */
export function withTimeout(promise, ms = 12000, label = 'Request') {
  let timer
  return Promise.race([
    Promise.resolve(promise).finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new TimeoutError(label, ms)), ms)
    }),
  ])
}

/** Circuit breaker for external services (Supabase). Fails fast during outages. */
export class CircuitBreaker {
  constructor({ name = 'service', threshold = 4, resetMs = 20000, halfOpenCalls = 1, ignoreErrors = () => false } = {}) {
    this.name = name
    this.threshold = threshold
    this.resetMs = resetMs
    this.halfOpenCalls = halfOpenCalls
    this.ignoreErrors = ignoreErrors
    this.state = 'closed'
    this.failures = 0
    this.openedAt = 0
    this.halfOpenUsed = 0
  }

  async execute(fn) {
    if (this.state === 'open') {
      if (Date.now() - this.openedAt < this.resetMs) throw new CircuitOpenError()
      this.state = 'half-open'
      this.halfOpenUsed = 0
    }
    if (this.state === 'half-open' && this.halfOpenUsed >= this.halfOpenCalls) {
      throw new CircuitOpenError()
    }
    if (this.state === 'half-open') this.halfOpenUsed++

    try {
      const result = await fn()
      this.#success()
      return result
    } catch (err) {
      if (!this.ignoreErrors(err)) this.#failure(err)
      throw err
    }
  }

  #success() {
    this.failures = 0
    if (this.state !== 'closed') logger.info('circuit_recovered', { service: this.name })
    this.state = 'closed'
  }

  #failure(err) {
    this.failures++
    if (this.state === 'half-open' || this.failures >= this.threshold) {
      this.state = 'open'
      this.openedAt = Date.now()
      logger.warn('circuit_opened', { service: this.name, error: err?.message || 'unknown' })
    }
  }

  reset() {
    this.state = 'closed'
    this.failures = 0
    this.openedAt = 0
    this.halfOpenUsed = 0
  }
}

/** Retry transient failures with bounded exponential backoff. Never retries auth/validation errors. */
export async function retry(fn, { attempts = 2, baseMs = 250, shouldRetry } = {}) {
  const retryable = shouldRetry || ((err) =>
    err?.code === 'TIMEOUT' || err?.code === 'CIRCUIT_OPEN' ||
    err?.status >= 500 || err?.status === 429 || /network|fetch/i.test(err?.message || ''))
  let last
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (err) {
      last = err
      if (i === attempts - 1 || !retryable(err)) break
      await new Promise((r) => setTimeout(r, baseMs * 2 ** i))
    }
  }
  throw last
}
