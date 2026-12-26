import { describe, it, expect, vi } from 'vitest'
import { TTLCache, persisted } from '../lib/cache'
import { CircuitBreaker, retry, withTimeout, TimeoutError, CircuitOpenError } from '../lib/http'
import { logger, setLogSink } from '../lib/logger'
import { redact, safeStorage } from '../lib/safeStorage'
import { apiMetrics, newTraceContext, traced } from '../lib/metrics'

describe('cache and storage', () => {
  it('expires entries and invalidates by prefix', () => {
    const c = new TTLCache({ defaultTtlMs: 50 })
    c.set('user:1:a', 1)
    c.set('user:1:b', 2)
    c.set('user:2:a', 3)
    expect(c.get('user:1:a')).toBe(1)
    c.invalidatePrefix('user:1')
    expect(c.get('user:1:a')).toBeNull()
    expect(c.get('user:2:a')).toBe(3)
    c.set('short', 'gone', 5)
    return new Promise((r) => setTimeout(() => { expect(c.get('short')).toBeNull(); r() }, 15))
  })

  it('persists with TTL through safeStorage', () => {
    persisted.write('demo', { ok: true }, 10_000)
    expect(persisted.read('demo')).toEqual({ ok: true })
    persisted.invalidate('demo')
    expect(persisted.read('demo')).toBeNull()
  })

  it('redacts secrets recursively', () => {
    expect(redact({ password: 'p', nested: { api_key: 'k', name: 'Ada' } }))
      .toEqual({ password: '[REDACTED]', nested: { api_key: '[REDACTED]', name: 'Ada' } })
    expect(safeStorage.isPersistent()).toBe(true)
  })

  it('never logs credentials or email', () => {
    const records = []
    setLogSink((r) => records.push(r))
    logger.info('test_event', { email: 'a@b.com', token: 'secret', page: 'dashboard' })
    setLogSink(null)
    const s = JSON.stringify(records)
    expect(s).not.toContain('secret')
    expect(s).toContain('[REDACTED]')
    expect(s).toContain('dashboard')
    expect(records[0]).toHaveProperty('rid')
    expect(records[0]).toHaveProperty('ts')
  })
})

describe('resilience', () => {
  it('times out hanging requests', async () => {
    await expect(withTimeout(new Promise(() => {}), 10, 'Stuck')).rejects.toBeInstanceOf(TimeoutError)
  })

  it('opens circuit after threshold and recovers on success', async () => {
    const cb = new CircuitBreaker({ name: 'test', threshold: 2, resetMs: 20 })
    const fail = () => Promise.reject(new Error('down'))
    await expect(cb.execute(fail)).rejects.toThrow('down')
    await expect(cb.execute(fail)).rejects.toThrow('down')
    expect(cb.state).toBe('open')
    await expect(cb.execute(() => Promise.resolve('ok'))).rejects.toBeInstanceOf(CircuitOpenError)
    await new Promise((r) => setTimeout(r, 25))
    await expect(cb.execute(() => Promise.resolve('ok'))).resolves.toBe('ok')
    expect(cb.state).toBe('closed')
  })

  it('retries transient failures only', async () => {
    let calls = 0
    const res = await retry(async () => {
      calls++
      if (calls < 2) { const e = new Error('network'); e.code = 'TIMEOUT'; throw e }
      return 'done'
    }, { attempts: 3, baseMs: 1 })
    expect(res).toBe('done')
    expect(calls).toBe(2)

    let badCalls = 0
    await expect(retry(async () => {
      badCalls++
      const e = new Error('invalid'); e.status = 400; throw e
    }, { attempts: 3, baseMs: 1 })).rejects.toThrow('invalid')
    expect(badCalls).toBe(1)
  })

  it('records P50/P95/P99 latencies and W3C trace context', async () => {
    const records = []
    setLogSink((r) => records.push(r))
    apiMetrics.reset()
    for (let i = 1; i <= 10; i++) apiMetrics.record('query:test', i * 10)
    const p = apiMetrics.percentiles('query:test')
    expect(p.count).toBe(10)
    expect(p.p50).toBe(50)
    expect(p.p95).toBe(100)
    expect(p.p99).toBe(100)

    await expect(traced('query:fail', () => Promise.reject(new Error('boom')))).rejects.toThrow('boom')
    expect(apiMetrics.percentiles('query:fail').count).toBe(1)
    expect(records.at(-1)).toMatchObject({ msg: 'span', span: 'query:fail', ok: false })

    const ctx = newTraceContext()
    expect(ctx.traceId).toMatch(/^[0-9a-f]{32}$/)
    expect(ctx.traceparent).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/)
    setLogSink(null)
  })
})
