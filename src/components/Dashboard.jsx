import { useState } from 'react'
import { AlertTriangle, ArrowUpRight, CheckCircle2, Clock, Plus, Trash2, TrendingUp, XCircle } from 'lucide-react'
import ProgressRing from './ProgressRing'
import { canMiss, formatDate, mustAttend, STYLES, summarize, todayISO, toneFor } from '../lib/attendance'
import { addEntry, deleteEntry } from '../lib/store'

const TONES = {
  good: { color: '#10B981', label: 'On track', cls: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
  ok: { color: '#FF9500', label: 'Safe', cls: 'text-[#FF9500] bg-[#FF9500]/10 border-[#FF9500]/20' },
  warn: { color: '#F59E0B', label: 'Careful', cls: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
  danger: { color: '#EF4444', label: 'At risk', cls: 'text-red-400 bg-red-500/10 border-red-500/20' },
}

export default function Dashboard({ data, user, threshold, onRefresh, onToast, setTab }) {
  const { subjects, entries } = data
  const summary = summarize(entries)
  const tone = TONES[toneFor(summary.percent, threshold)]
  const miss = canMiss(summary.attended, summary.delivered, threshold)
  const need = mustAttend(summary.attended, summary.delivered, threshold)
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const [subjectId, setSubjectId] = useState('all')
  const [date, setDate] = useState(todayISO())
  const [status, setStatus] = useState('present')
  const [saving, setSaving] = useState(false)

  async function handleMark(e) {
    e.preventDefault()
    if (subjects.length === 0) return onToast('Add a subject first', 'error')
    setSaving(true)
    try {
      const targets = subjectId === 'all' ? subjects : subjects.filter((s) => s.id === subjectId)
      for (const s of targets) {
        const existing = entries.find((x) => x.subject_id === s.id && x.date === date)
        if (existing) {
          await deleteEntry(existing.id, user)
        }
        await addEntry({ subject_id: s.id, date, status }, user)
      }
      await onRefresh()
      onToast(`Marked ${targets.length === 1 ? targets[0].name : `${targets.length} subjects`} as ${status}`)
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const recent = [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
  const subjectById = Object.fromEntries(subjects.map((s) => [s.id, s]))

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#FF9500] font-semibold uppercase tracking-widest">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">{greeting} 👋</h1>
        <p className="text-sm text-neutral-400 mt-1">Here's where your attendance stands today.</p>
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
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border mb-3" style={{ color: tone.color, borderColor: `${tone.color}33`, background: `${tone.color}14` }}>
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

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Quick mark */}
        <section className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold">Mark attendance</h3>
              <p className="text-xs text-neutral-500 mt-0.5">Log a class in one tap</p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[#FF9500]/12 flex items-center justify-center text-[#FF9500]">
              <Plus className="w-4 h-4" />
            </span>
          </div>
          <form onSubmit={handleMark} className="space-y-4">
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Subject</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-white"
              >
                <option value="all">All subjects ({subjects.length})</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.code}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Date</label>
              <input
                type="date"
                value={date}
                max={todayISO()}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Status</label>
              <div className="grid grid-cols-3 gap-2">
                {['present', 'late', 'absent'].map((s) => {
                  const st = STYLES[s]
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStatus(s)}
                      className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold transition ${
                        status === s
                          ? `${st.bg} ${st.text} border-current`
                          : 'bg-[#0e0e0e] border-[#2a2a2a] text-neutral-500 hover:text-neutral-300'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                      {st.label}
                    </button>
                  )
                })}
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full bg-[#FF9500] hover:bg-[#ff7a00] disabled:opacity-50 text-black font-bold text-sm rounded-xl py-3 transition"
            >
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

          {subjects.length === 0 ? (
            <div className="text-center py-10 text-sm text-neutral-500">
              No subjects yet. <button onClick={() => setTab('subjects')} className="text-[#FF9500] font-semibold">Add your first subject →</button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {subjects.map((s) => {
                const st = summarize(entries, s.id)
                const t = TONES[toneFor(st.percent, threshold)]
                const cm = canMiss(st.attended, st.delivered, threshold)
                return (
                  <div key={s.id} className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-4 hover:border-white/15 transition">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color || '#FF9500' }} />
                          <p className="text-sm font-semibold truncate">{s.name}</p>
                        </div>
                        <p className="text-[11px] text-neutral-500 mt-0.5">{s.code} · {st.delivered} classes</p>
                      </div>
                      <span className="text-sm font-bold shrink-0" style={{ color: t.color }}>{st.percent}%</span>
                    </div>
                    <div className="h-1.5 bg-white/8 rounded-full overflow-hidden mt-3">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, st.percent)}%`, background: t.color }} />
                    </div>
                    <p className="text-[11px] mt-2.5" style={{ color: cm > 0 ? '#a3a3a3' : '#f87171' }}>
                      {cm > 0 ? `Can miss ${cm} more` : `Attend ${mustAttend(st.attended, st.delivered, threshold)} to reach ${threshold}%`}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recent activity */}
      <section className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold">Recent activity</h3>
          <span className="text-[11px] text-neutral-500">Latest {recent.length} entries</span>
        </div>
        {recent.length === 0 ? (
          <p className="text-sm text-neutral-500 py-4 text-center">No attendance logged yet.</p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {recent.map((e) => {
              const st = STYLES[e.status] || STYLES.present
              const s = subjectById[e.subject_id]
              return (
                <div key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${st.dot}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{s?.name || 'Deleted subject'}</p>
                      <p className="text-[11px] text-neutral-500">{formatDate(e.date)} · {s?.code || '—'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${st.bg} ${st.text}`}>{st.label}</span>
                    <button
                      onClick={async () => {
                        try { await deleteEntry(e.id, user); await onRefresh(); onToast('Entry removed') }
                        catch (err) { onToast(err.message, 'error') }
                      }}
                      className="text-neutral-600 hover:text-red-400 transition"
                      aria-label="Delete entry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
