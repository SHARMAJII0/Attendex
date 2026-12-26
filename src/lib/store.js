import { supabase, isSupabaseConfigured, runQuery, runQueryWithCount } from './supabase'
import { createDemoData } from '../data/demo'
import { safeStorage } from './safeStorage'
import { dataCache, persisted } from './cache'
import { logger } from './logger'
import { withTimeout } from './http'
import { summarize } from './attendance'

const DEMO_KEY = 'attendex.demo.v1'
const DEMO_FLAG = 'attendex.demo'
export const THRESHOLD_KEY = 'attendex.threshold'
export const PAGE_SIZE = 200

function uid() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function isDemoMode() {
  return !isSupabaseConfigured || safeStorage.get(DEMO_FLAG) === '1'
}

export function enableDemoMode() {
  safeStorage.set(DEMO_FLAG, '1')
  dataCache.clear()
}

export function getThreshold() {
  const v = Number(safeStorage.get(THRESHOLD_KEY))
  return v >= 1 && v <= 100 ? v : 75
}

export function setThreshold(value) {
  const n = Number(value)
  const clamped = Number.isFinite(n) ? Math.max(1, Math.min(100, Math.round(n))) : 75
  safeStorage.set(THRESHOLD_KEY, String(clamped))
  return clamped
}

function readDemo() {
  try {
    const raw = safeStorage.get(DEMO_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.subjects) && Array.isArray(parsed.entries) && Array.isArray(parsed.timetable)) {
        return parsed
      }
    }
  } catch {
    // fall through to fresh seed
  }
  const seed = createDemoData()
  writeDemo(seed)
  return seed
}

function writeDemo(data) {
  safeStorage.set(DEMO_KEY, JSON.stringify(data))
  persisted.write('demo', data, 10 * 60_000)
}

export function resetDemo() {
  safeStorage.remove(DEMO_KEY)
  dataCache.clear()
  return readDemo()
}

/** Portable JSON backup for local/demo mode. */
export function exportDemoJSON() {
  return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), ...readDemo() }, null, 2)
}

/** Validates and restores a JSON backup in demo mode. */
export function importDemoJSON(raw) {
  const parsed = JSON.parse(raw)
  const valid = parsed && Array.isArray(parsed.subjects) && Array.isArray(parsed.entries) && Array.isArray(parsed.timetable)
  if (!valid) throw new Error('Invalid Attendex backup file')
  const subjectIds = new Set(parsed.subjects.map((s) => String(s.id)))
  const clean = {
    subjects: parsed.subjects.map((s) => ({
      id: String(s.id), name: String(s.name || '').slice(0, 120), code: String(s.code || '').slice(0, 32),
      teacher: String(s.teacher || '').slice(0, 120), room: String(s.room || '').slice(0, 60),
      color: /^#[0-9A-Fa-f]{6}$/.test(s.color) ? s.color : '#FF9500',
    })).filter((s) => s.name),
    entries: parsed.entries
      .filter((e) => subjectIds.has(String(e.subject_id)) && /^\d{4}-\d{2}-\d{2}$/.test(String(e.date)) && ['present', 'late', 'absent'].includes(e.status))
      .map((e) => ({ id: String(e.id || uid()), subject_id: String(e.subject_id), date: String(e.date), status: e.status })),
    timetable: parsed.timetable
      .filter((t) => subjectIds.has(String(t.subject_id)) && Number.isInteger(Number(t.day)))
      .map((t) => ({
        id: String(t.id || uid()), subject_id: String(t.subject_id), day: Number(t.day),
        start_time: String(t.start_time || '09:00'), end_time: String(t.end_time || '10:00'),
        room: String(t.room || '').slice(0, 60), teacher: String(t.teacher || '').slice(0, 120),
      })),
  }
  writeDemo(clean)
  dataCache.clear()
  return clean
}

export function invalidateCache(user) {
  if (user?.id) dataCache.invalidatePrefix(`data:${user.id}`)
}

// ---------- Auth ----------

export function getSession() {
  if (isDemoMode()) {
    return Promise.resolve({ user: { id: 'demo', email: 'demo@attendex.app' } })
  }
  return withTimeout(supabase.auth.getSession(), 10_000, 'Get session')
    .then(({ data, error }) => {
      if (error) throw error
      return { user: data.session?.user ?? null }
    })
    .catch((err) => {
      logger.warn('session_check_failed', { error: err.message })
      return { user: null }
    })
}

export function onAuthChange(cb) {
  if (!isSupabaseConfigured) return () => {}
  const { data } = supabase.auth.onAuthStateChange((_event, session) => cb(session?.user ?? null))
  return () => data.subscription.unsubscribe()
}

export async function signIn(email, password) {
  const { data, error } = await withTimeout(
    supabase.auth.signInWithPassword({ email: email.trim(), password }),
    12_000,
    'Sign in',
  )
  if (error) {
    logger.warn('sign_in_failed', { reason: error.message })
    throw error
  }
  invalidateCache(data.user)
  return data.user
}

export async function signUp(email, password) {
  const { data, error } = await withTimeout(
    supabase.auth.signUp({ email: email.trim(), password }),
    12_000,
    'Sign up',
  )
  if (error) {
    logger.warn('sign_up_failed', { reason: error.message })
    throw error
  }
  return data.user
}

export async function signOut() {
  safeStorage.remove(DEMO_FLAG)
  dataCache.clear()
  if (supabase) await withTimeout(supabase.auth.signOut(), 8_000, 'Sign out').catch(() => {})
}

// ---------- Reads (paginated + cached + summarized server-side) ----------

const cacheKey = (user, name) => `data:${user.id}:${name}`

export async function loadData(user, { pageSize = PAGE_SIZE } = {}) {
  if (!user) return { subjects: [], entries: [], timetable: [], totalEntries: 0, summary: null, hasMore: false }
  if (isDemoMode()) {
    const demo = readDemo()
    const entries = [...demo.entries].sort((a, b) => b.date.localeCompare(a.date))
    const bySubject = {}
    for (const s of demo.subjects) bySubject[s.id] = summarize(demo.entries, s.id)
    return {
      subjects: demo.subjects,
      entries: entries.slice(0, pageSize),
      timetable: demo.timetable,
      totalEntries: entries.length,
      summary: { overall: summarize(demo.entries), bySubject },
      hasMore: entries.length > pageSize,
    }
  }

  const cached = dataCache.get(cacheKey(user, 'initial'))
  if (cached) return cached

  const [subjects, timetable, firstPage, summary] = await Promise.all([
    runQuery(() => supabase.from('subjects').select('*').eq('user_id', user.id).order('created_at'), 'subjects'),
    runQuery(() => supabase.from('timetable').select('*').eq('user_id', user.id).order('start_time'), 'timetable'),
    runQueryWithCount(() => supabase.from('attendance_entries').select('*', { count: 'exact' })
      .eq('user_id', user.id).order('date', { ascending: false }).range(0, pageSize - 1), 'entries:page1'),
    fetchSummary(user),
  ])

  const total = firstPage.count ?? firstPage.rows.length
  const result = {
    subjects: subjects || [],
    timetable: timetable || [],
    entries: firstPage.rows,
    totalEntries: total,
    hasMore: firstPage.count != null ? firstPage.rows.length < total : firstPage.rows.length === pageSize,
    summary,
  }
  dataCache.set(cacheKey(user, 'initial'), result, 30_000)
  persisted.write(`snapshot:${user.id}`, result, 15 * 60_000)
  logger.info('data_loaded', { userId: user.id, subjects: result.subjects.length, entries: result.entries.length, total: result.totalEntries })
  return result
}

/** Paginated history fetch — avoids downloading thousands of records at once. */
export async function loadEntriesPage(user, page = 0, pageSize = 100) {
  if (!user) return { rows: [], hasMore: false, total: 0 }
  if (isDemoMode()) {
    const all = [...readDemo().entries].sort((a, b) => b.date.localeCompare(a.date))
    const rows = all.slice(page * pageSize, (page + 1) * pageSize)
    return { rows, hasMore: (page + 1) * pageSize < all.length, total: all.length }
  }
  const key = cacheKey(user, `page:${page}:${pageSize}`)
  const cached = dataCache.get(key)
  if (cached) return cached
  const res = await runQueryWithCount(() => supabase.from('attendance_entries').select('*', { count: 'exact' })
    .eq('user_id', user.id).order('date', { ascending: false }).range(page * pageSize, (page + 1) * pageSize - 1),
  `entries:page${page + 1}`)
  const total = res.count ?? res.rows.length + page * pageSize
  const out = { rows: res.rows, hasMore: res.rows.length === pageSize && (res.count == null || total > (page + 1) * pageSize), total }
  dataCache.set(key, out, 30_000)
  return out
}

/** Server-side aggregate via Postgres RPC; falls back to a bounded recent window if RPC is not installed. */
async function fetchSummary(user) {
  try {
    const rpc = await withTimeout(supabase.rpc('attendex_summary'), 10_000, 'attendex_summary')
    if (rpc.error) throw rpc.error
    return rpc.data
  } catch (err) {
    // PGRST202 = function not found (schema.sql not yet applied); graceful degrade
    logger.warn('summary_rpc_unavailable', { code: err.code || err.message })
    const rows = await runQuery(() => supabase.from('attendance_entries').select('subject_id,status')
      .eq('user_id', user.id).limit(5000), 'summary:fallback')
    return { overall: summarize(rows || []), bySubject: {} }
  }
}

// ---------- Writes (atomic upserts + cache invalidation + optimistic friendly) ----------

const TABLES = {
  subjects: 'subjects',
  entries: 'attendance_entries',
  timetable: 'timetable',
}

function insertRow(key, row, user) {
  if (isDemoMode()) {
    const data = readDemo()
    const item = { id: uid(), ...row }
    data[key].unshift(item)
    writeDemo(data)
    dataCache.clear()
    return Promise.resolve(item)
  }
  return runQuery(() => supabase.from(TABLES[key]).insert({ ...row, user_id: user.id }).select().single(), `insert:${key}`)
    .then((item) => { invalidateCache(user); return item })
}

function updateRow(key, id, patch, user) {
  if (isDemoMode()) {
    const data = readDemo()
    data[key] = data[key].map((r) => (r.id === id ? { ...r, ...patch } : r))
    writeDemo(data)
    dataCache.clear()
    return Promise.resolve()
  }
  return runQuery(() => supabase.from(TABLES[key]).update(patch).eq('id', id).eq('user_id', user.id), `update:${key}`)
    .then(() => invalidateCache(user))
}

function deleteRow(key, id, user) {
  if (isDemoMode()) {
    const data = readDemo()
    data[key] = data[key].filter((r) => r.id !== id)
    if (key === 'subjects') {
      data.entries = data.entries.filter((r) => r.subject_id !== id)
      data.timetable = data.timetable.filter((r) => r.subject_id !== id)
    }
    writeDemo(data)
    dataCache.clear()
    return Promise.resolve()
  }
  return runQuery(() => supabase.from(TABLES[key]).delete().eq('id', id).eq('user_id', user.id), `delete:${key}`)
    .then(() => invalidateCache(user))
}

/** Atomic, idempotent upsert on (user_id, subject_id, date) — eliminates delete+insert races. */
export async function upsertEntry(row, user) {
  const clean = { ...row, created_at: new Date().toISOString() }
  if (isDemoMode()) {
    const data = readDemo()
    const idx = data.entries.findIndex((e) => e.subject_id === clean.subject_id && e.date === clean.date)
    if (idx >= 0) {
      data.entries[idx] = { ...data.entries[idx], status: clean.status }
      dataCache.clear()
      writeDemo(data)
      return Promise.resolve(data.entries[idx])
    }
    return insertRow('entries', clean, user)
  }
  const item = await runQuery(() => supabase.from('attendance_entries')
    .upsert({ ...clean, user_id: user.id }, { onConflict: 'user_id,subject_id,date' })
    .select().single(), 'upsert:entry')
  invalidateCache(user)
  return item
}

/** Single batched request for marking multiple subjects at once. */
export async function upsertEntries(rows, user) {
  if (!rows.length) return []
  const clean = rows.map((r) => ({ ...r, created_at: new Date().toISOString() }))
  if (isDemoMode()) {
    const data = readDemo()
    for (const r of clean) {
      const idx = data.entries.findIndex((e) => e.subject_id === r.subject_id && e.date === r.date)
      if (idx >= 0) data.entries[idx] = { ...data.entries[idx], status: r.status }
      else data.entries.unshift({ id: uid(), ...r })
    }
    writeDemo(data)
    dataCache.clear()
    return clean
  }
  const items = await runQuery(() => supabase.from('attendance_entries')
    .upsert(clean.map((r) => ({ ...r, user_id: user.id })), { onConflict: 'user_id,subject_id,date' })
    .select(), 'upsert:entries')
  invalidateCache(user)
  return items
}

export const addSubject = (row, user) => insertRow('subjects', row, user)
export const updateSubject = (id, patch, user) => updateRow('subjects', id, patch, user)
export const deleteSubject = (id, user) => deleteRow('subjects', id, user)
export const addEntry = upsertEntry
export const deleteEntry = (id, user) => deleteRow('entries', id, user)
export const addTimetable = (row, user) => insertRow('timetable', row, user)
export const deleteTimetable = (id, user) => deleteRow('timetable', id, user)
