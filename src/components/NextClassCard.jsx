import { useMemo } from 'react'
import { ArrowRight, Check, Clock, MapPin } from 'lucide-react'
import { DAY_NAMES, todayISO } from '../lib/attendance'
import { upsertEntry } from '../lib/store'

const toMinutes = (t) => {
  const [h, m] = String(t || '0:0').split(':').map(Number)
  return h * 60 + m
}

/** Student-friendly "Up next" widget built from the weekly timetable. */
export default function NextClassCard({ data, user, onRefresh, onToast }) {
  const { subjects, timetable, entries } = data
  const now = new Date()
  const todayIndex = (now.getDay() + 6) % 7
  const currentMinutes = now.getHours() * 60 + now.getMinutes()
  const byId = Object.fromEntries(subjects.map((s) => [s.id, s]))

  const next = useMemo(() => {
    const upcoming = timetable
      .filter((t) => Number(t.day) === todayIndex)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
      .find((t) => toMinutes(t.start_time) >= currentMinutes)
    return upcoming || null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timetable, todayIndex, currentMinutes])

  if (!next) {
    return (
      <div className="card p-5 flex items-center gap-4">
        <div className="w-11 h-11 rounded-2xl bg-white/5 flex items-center justify-center text-neutral-500 shrink-0">
          <Clock className="w-5 h-5" />
        </div>
        <div>
          <p className="text-sm font-semibold">No more classes today</p>
          <p className="text-xs text-neutral-500 mt-0.5">You're free for the rest of {DAY_NAMES[todayIndex]}.</p>
        </div>
      </div>
    )
  }

  const subject = byId[next.subject_id]
  const existing = entries.find((e) => e.subject_id === next.subject_id && e.date === todayISO())

  return (
    <div className="card p-5 flex flex-col sm:flex-row sm:items-center gap-4 relative overflow-hidden">
      <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-[#FF9500]/8 blur-2xl pointer-events-none" />
      <div className="w-11 h-11 rounded-2xl bg-[#FF9500]/15 text-[#FF9500] flex items-center justify-center shrink-0">
        <ArrowRight className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-[#FF9500]">Up next · {next.start_time}</p>
        <p className="text-base font-bold mt-0.5 truncate">{subject?.name || 'Deleted subject'}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-[11px] text-neutral-500">
          {next.room && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{next.room}</span>}
          {next.teacher && <span>{next.teacher}</span>}
        </div>
      </div>
      <button
        onClick={async () => {
          try {
            await upsertEntry({ subject_id: next.subject_id, date: todayISO(), status: existing?.status === 'present' ? 'absent' : 'present' }, user)
            await onRefresh()
            onToast(existing?.status === 'present' ? 'Marked absent' : `${subject?.name || 'Class'} marked present`)
          } catch (err) {
            onToast(err.message, 'error')
          }
        }}
        className={`shrink-0 flex items-center justify-center gap-1.5 text-xs font-bold rounded-xl px-4 py-2.5 border transition ${
          existing?.status === 'present'
            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
            : 'bg-[#FF9500] border-[#FF9500] text-black hover:bg-[#ff7a00]'
        }`}
      >
        <Check className="w-4 h-4" />
        {existing?.status === 'present' ? 'Checked in' : 'Mark present'}
      </button>
    </div>
  )
}
