import { useState } from 'react'
import { BookOpen, Plus, Search, Trash2, X } from 'lucide-react'
import { canMiss, mustAttend, summarize, todayISO } from '../lib/attendance'
import { useDebounce } from '../lib/hooks'
import { addSubject, deleteSubject, upsertEntry } from '../lib/store'
import ConfirmDialog from './ConfirmDialog'
import EmptyState from './EmptyState'

const COLORS = ['#FF9500', '#10B981', '#6366F1', '#EC4899', '#38BDF8', '#F59E0B', '#A855F7', '#EF4444']

export default function Subjects({ data, user, threshold, onRefresh, onToast, mutate }) {
  const { subjects, entries } = data
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const debounced = useDebounce(query, 200)
  const [form, setForm] = useState({ name: '', code: '', teacher: '', room: '', color: COLORS[0] })
  const [busy, setBusy] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)

  const filtered = subjects.filter((s) => {
    const q = debounced.trim().toLowerCase()
    return !q || [s.name, s.code, s.teacher, s.room].some((v) => String(v || '').toLowerCase().includes(q))
  })

  async function handleCreate(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await addSubject({ ...form, created_at: new Date().toISOString() }, user)
      setForm({ name: '', code: '', teacher: '', room: '', color: COLORS[subjects.length % COLORS.length] })
      setOpen(false)
      await onRefresh()
      onToast('Subject added')
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  async function quickMark(subject, status) {
    const today = todayISO()
    try {
      await mutate(
        () => upsertEntry({ subject_id: subject.id, date: today, status }, user),
        (prev) => {
          const next = prev.entries.filter((x) => !(x.subject_id === subject.id && x.date === today))
          return { ...prev, entries: [{ id: `optimistic-${Date.now()}`, subject_id: subject.id, date: today, status }, ...next], summary: null }
        },
      )
      onToast(`${subject.name}: ${status}`)
    } catch {
      // handled by mutate
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#FF9500] font-semibold uppercase tracking-widest">Your courses</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">Subjects</h1>
          <p className="text-sm text-neutral-400 mt-1">{subjects.length} subjects · target {threshold}%</p>
        </div>
        <button onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 bg-[#FF9500] hover:bg-[#ff7a00] text-black font-bold text-sm rounded-xl px-4 py-2.5 transition shrink-0">
          {open ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span className="hidden sm:inline">{open ? 'Close' : 'Add subject'}</span>
        </button>
      </div>

      {open && (
        <form onSubmit={handleCreate} className="card p-6 animate-in">
          <h3 className="font-bold mb-4">New subject</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Subject name *</label>
              <input required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Data Structures" className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm" />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Code</label>
              <input maxLength={32} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="CS-201" className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm" />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Teacher</label>
              <input maxLength={120} value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })}
                placeholder="Dr. R. Mehta" className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm" />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Room</label>
              <input maxLength={60} value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })}
                placeholder="Lab 3" className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm" />
            </div>
          </div>
          <div className="mt-4">
            <label className="block text-xs text-neutral-400 mb-2">Color</label>
            <div className="flex gap-2 flex-wrap">
              {COLORS.map((c) => (
                <button key={c} type="button" onClick={() => setForm({ ...form, color: c })}
                  className={`w-7 h-7 rounded-full transition ${form.color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141414]' : 'opacity-70 hover:opacity-100'}`}
                  style={{ background: c }} aria-label={`Color ${c}`} />
              ))}
            </div>
          </div>
          <button type="submit" disabled={busy} className="mt-5 bg-[#FF9500] hover:bg-[#ff7a00] disabled:opacity-50 text-black font-bold text-sm rounded-xl px-5 py-2.5">
            {busy ? 'Adding…' : 'Save subject'}
          </button>
        </form>
      )}

      {subjects.length > 3 && (
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search subjects…"
            className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl pl-9 pr-3 py-2.5 text-sm placeholder:text-neutral-600"
            aria-label="Search subjects" />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={query ? Search : BookOpen}
            title={query ? 'No matching subjects' : 'No subjects yet'}
            description={query ? 'Try another name, code, teacher, or room.' : 'Add a subject to start tracking your attendance.'}
            action={!query && <button onClick={() => setOpen(true)} className="text-xs font-bold text-[#FF9500]">Add a subject →</button>}
          />
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((s) => {
            const st = data.summary?.bySubject?.[s.id] || summarize(entries, s.id)
            const cm = canMiss(st.attended, st.delivered, threshold)
            const ma = mustAttend(st.attended, st.delivered, threshold)
            const barColor = st.percent >= threshold ? '#10B981' : st.percent >= threshold - 10 ? '#F59E0B' : '#EF4444'
            return (
              <div key={s.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-3 h-3 rounded-full mt-1.5 shrink-0" style={{ background: s.color || '#FF9500' }} />
                    <div className="min-w-0">
                      <h3 className="font-bold truncate">{s.name}</h3>
                      <p className="text-xs text-neutral-500 mt-0.5">{s.code || 'No code'} · {s.teacher || 'No teacher'} · {s.room || 'No room'}</p>
                    </div>
                  </div>
                  <button onClick={() => setPendingDelete(s)} className="text-neutral-600 hover:text-red-400 transition shrink-0" aria-label={`Delete ${s.name}`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-baseline justify-between mt-5">
                  <span className="text-3xl font-black tracking-tight" style={{ color: barColor }}>{st.percent}%</span>
                  <span className="text-xs text-neutral-500">{st.attended}/{st.delivered} attended</span>
                </div>
                <div className="h-2 bg-white/8 rounded-full overflow-hidden mt-2">
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, st.percent)}%`, background: barColor }} />
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                  <div className="rounded-xl bg-emerald-500/8 py-2"><p className="text-sm font-bold text-emerald-400">{st.present}</p><p className="text-[10px] text-neutral-500">Present</p></div>
                  <div className="rounded-xl bg-amber-500/8 py-2"><p className="text-sm font-bold text-amber-400">{st.late}</p><p className="text-[10px] text-neutral-500">Late</p></div>
                  <div className="rounded-xl bg-red-500/8 py-2"><p className="text-sm font-bold text-red-400">{st.absent}</p><p className="text-[10px] text-neutral-500">Absent</p></div>
                </div>

                <p className={`text-xs mt-3 ${cm > 0 ? 'text-neutral-400' : 'text-red-400'}`}>
                  {cm > 0 ? `You can miss ${cm} more ${cm === 1 ? 'class' : 'classes'}` : `Attend ${ma} more to reach ${threshold}%`}
                </p>

                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/[0.06]">
                  <span className="text-[11px] text-neutral-500 mr-auto">Mark today:</span>
                  {['present', 'late', 'absent'].map((status) => (
                    <button key={status} onClick={() => quickMark(s, status)}
                      className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border transition ${
                        status === 'present' ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                          : status === 'late' ? 'border-amber-500/25 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20'
                            : 'border-red-500/25 bg-red-500/10 text-red-400 hover:bg-red-500/20'
                      }`}>
                      {status[0].toUpperCase() + status.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Delete ${pendingDelete?.name || 'subject'}?`}
        message="This also removes all attendance logs and timetable slots for this subject. This cannot be undone."
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          const target = pendingDelete
          setPendingDelete(null)
          try {
            await deleteSubject(target.id, user)
            await onRefresh()
            onToast('Subject deleted')
          } catch (err) {
            onToast(err.message, 'error')
          }
        }}
      />
    </div>
  )
}
