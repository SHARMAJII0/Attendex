import { createClient } from '@supabase/supabase-js'
import { CircuitBreaker, withTimeout, retry } from './http'
import { logger } from './logger'
import { traced } from './metrics'

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim()
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false, // never accept auth tokens from URL fragments/referrers
      },
      global: { headers: { 'X-Client-Info': 'attendex/1.0' } },
    })
  : null

const isClientError = (err) => err?.status >= 400 && err?.status < 500 && err?.code !== 'TIMEOUT'

export const supabaseBreaker = new CircuitBreaker({
  name: 'supabase',
  threshold: 4,
  resetMs: 20_000,
  ignoreErrors: isClientError,
})

async function execute(build, label) {
  if (!supabase) throw new Error('Supabase is not configured')
  try {
    return await traced(label, () => supabaseBreaker.execute(() =>
      retry(() => withTimeout(Promise.resolve(build()), 12_000, label), { attempts: 2 })),
    { service: 'supabase' })
  } catch (err) {
    logger.warn('query_failed', { query: label, error: err?.message || 'unknown', code: err?.code })
    throw err
  }
}

function toError(result) {
  const err = new Error(result.error.message)
  err.code = result.error.code
  err.status = result.error.status || (result.error.code === '42501' ? 403 : 500)
  return err
}

/** Executes a Supabase builder with timeout, bounded retry and circuit breaking. */
export async function runQuery(build, label = 'Supabase query') {
  const result = await execute(build, label)
  if (result.error) throw toError(result)
  return result.data
}

/** Variant that also exposes exact total count for pagination. */
export async function runQueryWithCount(build, label = 'Supabase query') {
  const result = await execute(build, label)
  if (result.error) throw toError(result)
  return { rows: result.data || [], count: result.count ?? null }
}
