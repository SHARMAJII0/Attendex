import { useEffect, useState } from 'react'
import { CalendarDays, Clock, MapPin, Plus, Trash2, User2, X } from 'lucide-react'
import { DAY_NAMES } from '../lib/attendance'
import { addTimetable, deleteTimetable } from '../lib/store'
import ConfirmDialog from './ConfirmDialog'
import EmptyState from './EmptyState'

const todayDay = () => (new Date().getDay() + 6) % 7 // Monday = 0

export default function Timetable({ data, user, onRefresh, onToast, mutate }) {
  const { subjects, timetable } = data
  const [day, setDay] = useState(todayDay())
  const [open, setOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [form, setForm] = useState({
    subject_id: '',
    day: todayDay(),
    start_time: '09:00',
    end_time: '10:00',
    room: '',
    teacher: '',
  })

  useEffect(() => {
    if (!form.subject_id && subjects.length) setForm((f) => ({ ...f, subject_id: subjects[0].id }))
  }, [subjects, form.subject_id])

  const subjectById = Object.fromEntries(subjects.map((s) => [s.id, s]))
  const classes = timetable.filter((t) => Number(t.day) === day).sort((a, b) => a.start_time.localeCompare(b.start_time))

  async function handleCreate(e) {
    e.preventDefault()
    if (!form.subject_id) return onToast('Add a subject first', 'error')
    try {
      const s = subjectById[form.subject_id]
      await addTimetable({
        ...form,
        day: Number(form.day),
        room: form.room || s?.room || '',
        teacher: form.teacher || s?.teacher || '',
      }, user)
      setOpen(false)
      setDay(Number(form.day))
      await onRefresh()
      onToast('Class added to timetable')
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#FF9500] font-semibold uppercase tracking-widest">Weekly schedule</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">Timetable</h1>
          <p className="text-sm text-neutral-400 mt-1">See all classes with room & teacher info</p>
        </div>
        <button onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 bg-[#FF9500] hover:bg-[#ff7a00] text-black font-bold text-sm rounded-xl px-4 py-2.5 transition shrink-0">
          {open ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span className="hidden sm:inline">{open ? 'Close' : 'Add class'}</span>
        </button>
      </div>

      {open && (
        <form onSubmit={handleCreate} className="card p-6 animate-in">
          <h3 className="font-bold mb-4">Add a class slot</h3>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-neutral-400 mb-1.5">Subject *</label>
              <select required value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm">
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.code}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Day *</label>
              <select value={form.day} onChange={(e) => setForm({ ...form, day: Number(e.target.value) })}
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm">
                {DAY_NAMES.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Start</label>
              <input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm" />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">End</label>
              <input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm" />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Room</label>
              <input maxLength={60} value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder="Room 204"
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm" />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs text-neutral-400 mb-1.5">Teacher</label>
              <input maxLength={120} value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })} placeholder="Prof. A. Kapoor"
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm" />
            </div>
          </div>
          <button type="submit" className="mt-5 bg-[#FF9500] hover:bg-[#ff7a00] text-black font-bold text-sm rounded-xl px-5 py-2.5">Save class</button>
        </form>
      )}

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {DAY_NAMES.map((d, i) => (
          <button key={d} onClick={() => setDay(i)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold shrink-0 border transition ${
              day === i ? 'bg-[#FF9500] border-[#FF9500] text-black' : 'bg-[#141414] border-[#272727] text-neutral-400 hover:text-white'
            }`}>
            {d.slice(0, 3)}
            {i === todayDay() && <span className={`ml-1.5 inline-block w-1.5 h-1.5 rounded-full ${day === i ? 'bg-black' : 'bg-[#FF9500]'}`} />}
          </button>
        ))}
      </div>

      <section className="card p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#FF9500]" />
            <h3 className="font-bold">{DAY_NAMES[day]}</h3>
          </div>
          <span className="text-[11px] text-neutral-500">{classes.length} {classes.length === 1 ? 'class' : 'classes'}</span>
        </div>

        {classes.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title={`No classes on ${DAY_NAMES[day]}`}
            description="Enjoy the free day, or add a class slot to your timetable."
            action={<button onClick={() => { setForm((f) => ({ ...f, day })); setOpen(true) }} className="text-xs font-bold text-[#FF9500]">Add a class →</button>}
          />
        ) : (
          <div className="space-y-3">
            {classes.map((t) => {
              const s = subjectById[t.subject_id]
              return (
                <div key={t.id} className="flex items-start gap-4 rounded-2xl bg-white/[0.03] border border-white/[0.06] p-4">
                  <div className="text-center min-w-[58px]">
                    <p className="text-sm font-bold text-[#FF9500]">{t.start_time}</p>
                    <p className="text-[10px] text-neutral-500">{t.end_time}</p>
                  </div>
                  <div className="w-0.5 self-stretch rounded-full shrink-0" style={{ background: s?.color || '#FF9500' }} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{s?.name || 'Deleted subject'}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-[11px] text-neutral-500">
                      {t.room && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{t.room}</span>}
                      {t.teacher && <span className="flex items-center gap-1"><User2 className="w-3 h-3" />{t.teacher}</span>}
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{t.start_time} – {t.end_time}</span>
                    </div>
                  </div>
                  <button onClick={() => setPendingDelete(t)} className="text-neutral-600 hover:text-red-400 transition" aria-label="Delete class">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Remove class slot?"
        message="This removes the class from your timetable only; attendance records stay intact."
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          const target = pendingDelete
          setPendingDelete(null)
          try {
            await mutate(
              () => deleteTimetable(target.id, user),
              (prev) => ({ ...prev, timetable: prev.timetable.filter((x) => x.id !== target.id) }),
            )
            onToast('Class removed')
          } catch {
            // handled by mutate
          }
        }}
      />
    </div>
  )
}
