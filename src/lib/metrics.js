import { logger } from './logger'

/** Rolling latency window with P50/P95/P99 calculation for API performance monitoring. */
export class LatencyMonitor {
  constructor({ window = 100, alertP95Ms = 4000 } = {}) {
    this.window = window
    this.alertP95Ms = alertP95Ms
    this.samples = []
  }

  record(label, durationMs, ok = true) {
    this.samples.push({ label, ms: Math.round(durationMs * 10) / 10, ok, ts: Date.now() })
    if (this.samples.length > this.window) this.samples.shift()
    if (durationMs > this.alertP95Ms) {
      logger.warn('slow_query', { query: label, duration_ms: Math.round(durationMs), threshold_ms: this.alertP95Ms })
    }
  }

  percentiles(label = null) {
    const values = this.samples
      .filter((s) => !label || s.label === label)
      .map((s) => s.ms)
      .sort((a, b) => a - b)
    if (!values.length) return { count: 0, p50: 0, p95: 0, p99: 0 }
    const q = (p) => values[Math.min(values.length - 1, Math.ceil((p / 100) * values.length) - 1)]
    return { count: values.length, p50: q(50), p95: q(95), p99: q(99) }
  }

  reset() {
    this.samples = []
  }
}

export const apiMetrics = new LatencyMonitor()

/** W3C Trace Context compatible IDs for OpenTelemetry-style correlation. */
export function newTraceContext() {
  const hex = (n) => n.toString(16).padStart(16, '0')
  const rand = () => Math.floor(Math.random() * 0xffffffff)
  return {
    traceId: `${hex(rand())}${hex(rand())}`,
    spanId: hex(rand()),
    traceparent: `00-${hex(rand())}${hex(rand())}-${hex(rand())}-01`,
  }
}

/** Times an async operation and emits a structured span log with trace context. */
export async function traced(label, fn, meta = {}) {
  const ctx = newTraceContext()
  const start = performance.now()
  let ok = true
  try {
    return await fn()
  } catch (err) {
    ok = false
    throw err
  } finally {
    const durationMs = Math.round((performance.now() - start) * 10) / 10
    apiMetrics.record(label, durationMs, ok)
    logger.info('span', { span: label, duration_ms: durationMs, ok, trace_id: ctx.traceId, span_id: ctx.spanId, ...meta })
  }
}
