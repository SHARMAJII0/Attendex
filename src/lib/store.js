import { supabase, isSupabaseConfigured } from './supabase'
import { createDemoData } from '../data/demo'

const DEMO_KEY = 'attendex.demo.v1'
const DEMO_FLAG = 'attendex.demo'
export const THRESHOLD_KEY = 'attendex.threshold'

function uid() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function isDemoMode() {
  return !isSupabaseConfigured || localStorage.getItem(DEMO_FLAG) === '1'
}

export function enableDemoMode() {
  localStorage.setItem(DEMO_FLAG, '1')
}

export function getThreshold() {
  const v = Number(localStorage.getItem(THRESHOLD_KEY))
  return v >= 1 && v <= 100 ? v : 75
}

export function setThreshold(value) {
  localStorage.setItem(THRESHOLD_KEY, String(Math.max(1, Math.min(100, Number(value) || 75))))
}

function readDemo() {
  try {
    const raw = localStorage.getItem(DEMO_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    // fall through to fresh seed
  }
  const seed = createDemoData()
  localStorage.setItem(DEMO_KEY, JSON.stringify(seed))
  return seed
}

function writeDemo(data) {
  localStorage.setItem(DEMO_KEY, JSON.stringify(data))
}

export function resetDemo() {
  localStorage.removeItem(DEMO_KEY)
  return readDemo()
}

// ---------- Auth ----------

export function getSession() {
  if (!isSupabaseConfigured) return Promise.resolve({ user: isDemoMode() ? { id: 'demo', email: 'demo@attendex.app' } : null })
  return supabase.auth.getSession().then(({ data }) => ({ user: data.session?.user ?? null }))
}

export function onAuthChange(cb) {
  if (!isSupabaseConfigured) return () => {}
  const { data } = supabase.auth.onAuthStateChange((_event, session) => cb(session?.user ?? null))
  return () => data.subscription.unsubscribe()
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data.user
}

export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) throw error
  return data.user
}

export async function signOut() {
  localStorage.removeItem(DEMO_FLAG)
  if (supabase) await supabase.auth.signOut()
}

// ---------- Data ----------

export async function loadData(user) {
  if (!user) return { subjects: [], entries: [], timetable: [] }
  if (isDemoMode()) return readDemo()

  const [subjects, entries, timetable] = await Promise.all([
    supabase.from('subjects').select('*').eq('user_id', user.id).order('created_at'),
    supabase.from('attendance_entries').select('*').eq('user_id', user.id).order('date', { ascending: false }),
    supabase.from('timetable').select('*').eq('user_id', user.id).order('start_time'),
  ])
  for (const r of [subjects, entries, timetable]) if (r.error) throw r.error
  return { subjects: subjects.data, entries: entries.data, timetable: timetable.data }
}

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
    return Promise.resolve(item)
  }
  return supabase.from(TABLES[key]).insert({ ...row, user_id: user.id }).select().single()
    .then(({ data, error }) => { if (error) throw error; return data })
}

function updateRow(key, id, patch, user) {
  if (isDemoMode()) {
    const data = readDemo()
    data[key] = data[key].map((r) => (r.id === id ? { ...r, ...patch } : r))
    writeDemo(data)
    return Promise.resolve()
  }
  return supabase.from(TABLES[key]).update(patch).eq('id', id).eq('user_id', user.id)
    .then(({ error }) => { if (error) throw error })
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
    return Promise.resolve()
  }
  return supabase.from(TABLES[key]).delete().eq('id', id).eq('user_id', user.id)
    .then(({ error }) => { if (error) throw error })
}

export const addSubject = (row, user) => insertRow('subjects', row, user)
export const updateSubject = (id, patch, user) => updateRow('subjects', id, patch, user)
export const deleteSubject = (id, user) => deleteRow('subjects', id, user)
export const addEntry = (row, user) => insertRow('entries', {
  ...row,
  created_at: new Date().toISOString(),
}, user)
export const deleteEntry = (id, user) => deleteRow('entries', id, user)
export const addTimetable = (row, user) => insertRow('timetable', row, user)
export const deleteTimetable = (id, user) => deleteRow('timetable', id, user)
