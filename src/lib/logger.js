import { redact } from './safeStorage'

let requestCounter = 0
export const requestId = () => `req-${Date.now().toString(36)}-${(++requestCounter).toString(36)}`

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 }
let minLevel = import.meta.env?.DEV ? 'debug' : 'warn'
let sink = null

export function setLogLevel(level) {
  if (LEVELS[level]) minLevel = level
}

export function setLogSink(fn) {
  sink = fn
}

/** Structured JSON log with timestamp, severity, request ID and redacted context. No PII. */
export function log(level, message, context = {}) {
  if (LEVELS[level] < LEVELS[minLevel]) return
  const rid = context.rid || requestId()
  const record = {
    ts: new Date().toISOString(),
    level,
    service: 'attendex',
    rid,
    msg: message,
    ...redact(context),
  }
  if (sink) {
    try { sink(record) } catch { /* never break app because of logging */ }
    return
  }
  const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.debug
  fn(JSON.stringify(record))
}

export const logger = {
  debug: (msg, ctx) => log('debug', msg, ctx),
  info: (msg, ctx) => log('info', msg, ctx),
  warn: (msg, ctx) => log('warn', msg, ctx),
  error: (msg, ctx) => log('error', msg, ctx),
}
