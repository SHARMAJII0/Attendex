import { useState } from 'react'
import { AlertTriangle, ArrowUpRight, CheckCircle2, Flame, Plus, TrendingUp } from 'lucide-react'
import ProgressRing from './ProgressRing'
import NextClassCard from './NextClassCard'
import AttendancePlanner from './AttendancePlanner'
import HistoryPanel from './HistoryPanel'
import EmptyState from './EmptyState'
import { attendanceStreak, canMiss, mustAttend, STYLES, summarize, todayISO, toneFor } from '../lib/attendance'
import { upsertEntries } from '../lib/store'

const TONES = {
  good: { color: '#10B981', label: 'On track' },
  ok: { color: '#FF9500', label: 'Safe' },
  warn: { color: '#F59E0B', label: 'Careful' },
  danger: { color: '#EF4444', label: 'At risk' },
}

export default function Dashboard({ data, user, threshold, onRefresh, onToast, mutate, setTab }) {
  const { subjects, entries } = data
  const summary = data.summary?.overall || summarize(entries)
  const tone = TONES[toneFor(summary.percent, threshold)]
  const miss = canMiss(summary.attended, summary.delivered, threshold)
  const need = mustAttend(summary.attended, summary.delivered, threshold)
  const streak = attendanceStreak(entries)
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const [subjectId, setSubjectId] = useState('all')
  const [date, setDate] = useState(todayISO())
  const [status, setStatus] = useState('present')
  const [saving, setSaving] = useState(false)

  const subjectStats = subjects.map((s) => {
    const st = data.summary?.bySubject?.[s.id] || summarize(entries, s.id)
    return { ...s, ...st, miss: canMiss(st.attended, st.delivered, threshold) }
  })
  const attention = subjectStats.filter((s) => s.delivered > 0 && s.percent < threshold)

  async function handleMark(e) {
    e.preventDefault()
    if (subjects.length === 0) return onToast('Add a subject first', 'error')
    setSaving(true)
    const targets = subjectId === 'all' ? subjects : subjects.filter((s) => s.id === subjectId)
    const rows = targets.map((s) => ({ subject_id: s.id, date, status }))
    try {
      await mutate(
        () => upsertEntries(rows, user),
        (prev) => {
          const seen = new Set(rows.map((r) => `${r.subject_id}:${r.date}`))
          const nextEntries = [...prev.entries.filter((x) => !seen.has(`${x.subject_id}:${x.date}`)),
            ...rows.map((r, i) => ({ ...r, id: `optimistic-${Date.now()}-${i}` }))]
          return { ...prev, entries: nextEntries, summary: null }
        },
      )
      onToast(`Marked ${targets.length === 1 ? targets[0].name : `${targets.length} subjects`} as ${status}`)
    } catch {
      // rollback + toast handled by mutate
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-[#FF9500] font-semibold uppercase tracking-widest">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">{greeting} 👋</h1>
          <p className="text-sm text-neutral-400 mt-1">Here's where your attendance stands today.</p>
        </div>
        {streak > 0 && (
          <div className="flex items-center gap-2 rounded-2xl bg-[#FF9500]/10 border border-[#FF9500]/25 px-3.5 py-2 text-xs font-semibold text-[#FF9500]">
            <Flame className="w-4 h-4" /> {streak}-day clean streak
          </div>
        )}
      </div>

      {/* Hero */}
      <section className="card p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[#FF9500]/10 blur-3xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row items-center gap-8 relative">
          <ProgressRing percent={summary.percent} color={tone.color}>
            <span className="text-4xl font-black tracking-tighter">{summary.percent}%</span>
            <span className="text-[11px] text-neutral-500 mt-0.5">overall</span>
          </ProgressRing>

          <div className="flex-1 w-full text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border mb-3"
              style={{ color: tone.color, borderColor: `${tone.color}33`, background: `${tone.color}14` }}>
              <TrendingUp className="w-3.5 h-3.5" /> {tone.label}
            </div>
            <h2 className="text-xl font-bold tracking-tight">Overall Attendance</h2>
            <p className="text-sm text-neutral-400 mt-1">
              {summary.attended} attended out of {summary.delivered} classes · target {threshold}%
            </p>

            <div className="grid grid-cols-3 gap-2 mt-5">
              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-3">
                <p className="text-[11px] text-neutral-500">Present</p>
                <p className="text-lg font-bold text-emerald-400 mt-0.5">{summary.present}</p>
              </div>
              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-3">
                <p className="text-[11px] text-neutral-500">Late</p>
                <p className="text-lg font-bold text-amber-400 mt-0.5">{summary.late}</p>
              </div>
              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-3">
                <p className="text-[11px] text-neutral-500">Absent</p>
                <p className="text-lg font-bold text-red-400 mt-0.5">{summary.absent}</p>
              </div>
            </div>

            <div className={`mt-4 flex items-start gap-2.5 rounded-2xl p-3.5 text-sm border ${
              miss > 0 ? 'bg-[#FF9500]/8 border-[#FF9500]/20 text-neutral-200' : 'bg-red-500/8 border-red-500/20 text-red-200'
            }`}>
              {miss > 0 ? <CheckCircle2 className="w-4 h-4 text-[#FF9500] shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />}
              <span>
                {miss > 0
                  ? <>You can miss <strong className="text-[#FF9500]">{miss} {miss === 1 ? 'class' : 'classes'}</strong> and still stay at {threshold}%.</>
                  : <>You can't miss any more classes. Attend the next <strong>{need}</strong> to reach {threshold}%.</>}
              </span>
            </div>
          </div>
        </div>
      </section>

      {attention.length > 0 && (
        <section className="rounded-2xl bg-red-500/8 border border-red-500/20 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <p className="text-xs text-red-200 flex-1">
            <strong>{attention.length} {attention.length === 1 ? 'subject needs' : 'subjects need'} attention:</strong>{' '}
            {attention.map((s) => `${s.name} (${s.percent}%)`).join(', ')}
          </p>
          <button onClick={() => setTab('subjects')} className="text-xs font-bold text-red-300 hover:text-white shrink-0">
            Review →
          </button>
        </section>
      )}

      <NextClassCard data={data} user={user} onRefresh={onRefresh} onToast={onToast} />

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Quick mark */}
        <section className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold">Mark attendance</h3>
              <p className="text-xs text-neutral-500 mt-0.5">Instant batch update</p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[#FF9500]/12 flex items-center justify-center text-[#FF9500]">
              <Plus className="w-4 h-4" />
            </span>
          </div>
          <form onSubmit={handleMark} className="space-y-4">
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Subject</label>
              <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-white">
                <option value="all">All subjects ({subjects.length})</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.code}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Date</label>
              <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-white" />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Status</label>
              <div className="grid grid-cols-3 gap-2">
                {['present', 'late', 'absent'].map((s) => {
                  const st = STYLES[s]
                  return (
                    <button key={s} type="button" onClick={() => setStatus(s)}
                      className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold transition ${
                        status === s ? `${st.bg} ${st.text} border-current`
                          : 'bg-[#0e0e0e] border-[#2a2a2a] text-neutral-500 hover:text-neutral-300'
                      }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                      {st.label}
                    </button>
                  )
                })}
              </div>
            </div>
            <button type="submit" disabled={saving}
              className="w-full bg-[#FF9500] hover:bg-[#ff7a00] disabled:opacity-50 text-black font-bold text-sm rounded-xl py-3 transition">
              {saving ? 'Saving…' : 'Save attendance'}
            </button>
          </form>
        </section>

        {/* Subject overview */}
        <section className="card p-6 lg:col-span-3">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold">Subjects</h3>
              <p className="text-xs text-neutral-500 mt-0.5">Progress towards {threshold}%</p>
            </div>
            <button onClick={() => setTab('subjects')} className="text-xs font-semibold text-[#FF9500] flex items-center gap-1 hover:underline">
              Manage <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {subjectStats.length === 0 ? (
            <EmptyState
              title="No subjects yet"
              description="Add your first subject to start tracking attendance."
              action={<button onClick={() => setTab('subjects')} className="text-xs font-bold text-[#FF9500]">Add a subject →</button>}
            />
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {subjectStats.map((s) => {
                const t = TONES[toneFor(s.percent, threshold)]
                return (
                  <div key={s.id} className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-4 hover:border-white/15 transition">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color || '#FF9500' }} />
                          <p className="text-sm font-semibold truncate">{s.name}</p>
                        </div>
                        <p className="text-[11px] text-neutral-500 mt-0.5">{s.code} · {s.delivered} classes</p>
                      </div>
                      <span className="text-sm font-bold shrink-0" style={{ color: t.color }}>{s.percent}%</span>
                    </div>
                    <div className="h-1.5 bg-white/8 rounded-full overflow-hidden mt-3">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, s.percent)}%`, background: t.color }} />
                    </div>
                    <p className="text-[11px] mt-2.5" style={{ color: s.miss > 0 ? '#a3a3a3' : '#f87171' }}>
                      {s.miss > 0 ? `Can miss ${s.miss} more` : `Attend ${mustAttend(s.attended, s.delivered, threshold)} to reach ${threshold}%`}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>

      <AttendancePlanner entries={entries} threshold={threshold} />
      <HistoryPanel data={data} user={user} onRefresh={onRefresh} onToast={onToast} />
    </div>
  )
}
