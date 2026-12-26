export const DEFAULT_THRESHOLD = 75

export function percentage(attended, delivered) {
  if (!delivered) return 100
  return Math.round((attended / delivered) * 1000) / 10
}

export function summarize(entries, subjectId = null) {
  const list = subjectId ? entries.filter((e) => e.subject_id === subjectId) : entries
  const present = list.filter((e) => e.status === 'present').length
  const late = list.filter((e) => e.status === 'late').length
  const absent = list.filter((e) => e.status === 'absent').length
  const delivered = list.length
  const attended = present + late
  return {
    present,
    late,
    absent,
    delivered,
    attended,
    percent: percentage(attended, delivered),
  }
}

/** Max further classes you can skip and still stay at or above the threshold. */
export function canMiss(attended, delivered, threshold = DEFAULT_THRESHOLD) {
  const t = threshold / 100
  if (t >= 1 || t <= 0) return 0
  return Math.max(0, Math.floor(attended / t - delivered))
}

/** Min consecutive classes you must attend to reach the threshold. */
export function mustAttend(attended, delivered, threshold = DEFAULT_THRESHOLD) {
  const t = threshold / 100
  if (t >= 1 || t <= 0) return 0
  return Math.max(0, Math.ceil((t * delivered - attended) / (1 - t)))
}

/** Projected percentage after attending `attendedNext` of `totalNext` upcoming classes. */
export function projectPercent(attended, delivered, attendedNext, totalNext) {
  return percentage(attended + attendedNext, delivered + totalNext)
}

export function toneFor(percent, threshold = DEFAULT_THRESHOLD) {
  if (percent >= threshold + 10) return 'good'
  if (percent >= threshold) return 'ok'
  if (percent >= threshold - 10) return 'warn'
  return 'danger'
}

/** Consecutive logged days (ending today or yesterday) with no absence. */
export function attendanceStreak(entries, subjectId = null) {
  const list = subjectId ? entries.filter((e) => e.subject_id === subjectId) : entries
  if (!list.length) return 0
  const byDate = new Map()
  for (const e of list) {
    if (!byDate.has(e.date)) byDate.set(e.date, [])
    byDate.get(e.date).push(e.status)
  }
  const d = new Date()
  const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  if (!byDate.has(key(d))) d.setDate(d.getDate() - 1) // allow streak to continue from yesterday
  let streak = 0
  while (byDate.has(key(d))) {
    const statuses = byDate.get(key(d))
    if (statuses.some((s) => s === 'absent')) break
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}

/** CSV export for college attendance submissions. */
export function toCSV(entries, subjects) {
  const byId = Object.fromEntries(subjects.map((s) => [s.id, s]))
  const rows = [['Date', 'Subject', 'Code', 'Status']]
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date))
  for (const e of sorted) {
    const s = byId[e.subject_id]
    const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    rows.push([e.date, s?.name || 'Deleted subject', s?.code || '', e.status].map(escape).join(','))
  }
  return rows.join('\r\n')
}

export const STYLES = {
  present: { label: 'Present', dot: 'bg-emerald-500', text: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  late: { label: 'Late', dot: 'bg-amber-500', text: 'text-amber-400', bg: 'bg-amber-500/10' },
  absent: { label: 'Absent', dot: 'bg-red-500', text: 'text-red-400', bg: 'bg-red-500/10' },
}

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function formatDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(`${dateStr}T00:00:00`)
  return Number.isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
