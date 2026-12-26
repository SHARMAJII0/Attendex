import { useMemo, useState } from 'react'
import { BarChart3, SlidersHorizontal } from 'lucide-react'
import { canMiss, formatDate, mustAttend, summarize } from '../lib/attendance'
import { useDebounce } from '../lib/hooks'
import EmptyState from './EmptyState'

export default function Analytics({ data, threshold }) {
  const { subjects, entries } = data
  const summary = data.summary?.overall || summarize(entries)
  const [target, setTarget] = useState(threshold)
  const [query, setQuery] = useState('')
  const debounced = useDebounce(query, 200)

  const perSubject = useMemo(
    () => subjects
      .map((s) => ({ ...s, ...(data.summary?.bySubject?.[s.id] || summarize(entries, s.id)) }))
      .filter((s) => !debounced || [s.name, s.code, s.teacher].some((v) => String(v || '').toLowerCase().includes(debounced.toLowerCase())))
      .sort((a, b) => a.percent - b.percent),
    [subjects, entries, data.summary, debounced],
  )

  const trend = useMemo(() => {
    const dates = [...new Set(entries.map((e) => e.date))].sort().slice(-10)
    return dates.map((date) => {
      const list = entries.filter((e) => e.date === date)
      return {
        date,
        present: list.filter((e) => e.status === 'present').length,
        late: list.filter((e) => e.status === 'late').length,
        absent: list.filter((e) => e.status === 'absent').length,
      }
    })
  }, [entries])

  const maxTrend = Math.max(1, ...trend.map((d) => d.present + d.late + d.absent))

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#FF9500] font-semibold uppercase tracking-widest">Deep dive</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">Analytics</h1>
        <p className="text-sm text-neutral-400 mt-1">Understand your habits and plan ahead</p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="card p-5">
          <p className="text-xs text-neutral-500">Overall percentage</p>
          <p className="text-3xl font-black tracking-tight text-[#FF9500] mt-2">{summary.percent}%</p>
          <p className="text-[11px] text-neutral-500 mt-1">{summary.attended} of {summary.delivered} classes</p>
        </div>
        <div className="card p-5">
          <p className="text-xs text-neutral-500">On-time rate</p>
          <p className="text-3xl font-black tracking-tight text-emerald-400 mt-2">
            {summary.delivered ? Math.round((summary.present / summary.delivered) * 100) : 100}%
          </p>
          <p className="text-[11px] text-neutral-500 mt-1">{summary.present} present · {summary.late} late</p>
        </div>
        <div className="card p-5">
          <p className="text-xs text-neutral-500">Lowest subject</p>
          <p className="text-lg font-bold mt-2 truncate">{perSubject[0]?.name || '—'}</p>
          <p className="text-[11px] text-red-400 mt-1">{perSubject[0] ? `${perSubject[0].percent}% attended` : 'Add subjects to see'}</p>
        </div>
      </div>

      <section className="card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#FF9500]" />
            <h3 className="font-bold">Subject-wise breakdown</h3>
          </div>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter subjects…"
            className="bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2 text-xs w-full sm:w-52 placeholder:text-neutral-600"
            aria-label="Filter subjects in analytics" />
        </div>
        {perSubject.length === 0 ? (
          <EmptyState icon={BarChart3} title="No subjects to compare" description="Add subjects or adjust your filter." />
        ) : (
          <div className="space-y-4">
            {perSubject.map((s) => {
              const col = s.percent >= threshold ? '#10B981' : s.percent >= threshold - 10 ? '#F59E0B' : '#EF4444'
              return (
                <div key={s.id}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-medium flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ background: s.color || '#FF9500' }} />
                      {s.name}
                    </span>
                    <span className="font-bold" style={{ color: col }}>{s.percent}%</span>
                  </div>
                  <div className="relative h-2.5 bg-white/[0.06] rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, s.percent)}%`, background: col }} />
                    <div className="absolute top-0 bottom-0 w-px bg-white/50" style={{ left: `${threshold}%` }} title={`${threshold}% target`} />
                  </div>
                </div>
              )
            })}
            <p className="text-[11px] text-neutral-600 pt-1">The white line marks your {threshold}% target.</p>
          </div>
        )}
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card p-6">
          <h3 className="font-bold mb-1">Daily trend</h3>
          <p className="text-xs text-neutral-500 mb-5">Last {trend.length} days with classes (recent page)</p>
          {trend.length === 0 ? (
            <EmptyState icon={BarChart3} title="No trend data yet" description="Log a few classes to see your daily pattern." />
          ) : (
            <div className="flex items-end gap-2 h-40">
              {trend.map((d) => {
                const total = d.present + d.late + d.absent
                return (
                  <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 group">
                    <div className="w-full flex flex-col-reverse rounded-t-lg overflow-hidden" style={{ height: `${(total / maxTrend) * 100}%` }}>
                      <div className="bg-emerald-500" style={{ height: `${(d.present / total) * 100}%` }} />
                      <div className="bg-amber-500" style={{ height: `${(d.late / total) * 100}%` }} />
                      <div className="bg-red-500" style={{ height: `${(d.absent / total) * 100}%` }} />
                    </div>
                    <span className="text-[9px] text-neutral-500">{formatDate(d.date)}</span>
                  </div>
                )
              })}
            </div>
          )}
          <div className="flex gap-4 mt-4 text-[10px] text-neutral-500">
            <span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-emerald-500" />Present</span>
            <span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-amber-500" />Late</span>
            <span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-red-500" />Absent</span>
          </div>
        </section>

        <section className="card p-6">
          <div className="flex items-center gap-2 mb-1">
            <SlidersHorizontal className="w-4 h-4 text-[#FF9500]" />
            <h3 className="font-bold">What-if calculator</h3>
          </div>
          <p className="text-xs text-neutral-500 mb-5">Adjust the required percentage</p>
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-sm text-neutral-400">Target threshold</span>
            <span className="text-2xl font-black text-[#FF9500]">{target}%</span>
          </div>
          <input type="range" min={50} max={95} step={1} value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            className="w-full accent-[#FF9500]" aria-label="Target threshold" />
          <div className="grid grid-cols-2 gap-3 mt-6">
            <div className="rounded-2xl bg-[#FF9500]/10 border border-[#FF9500]/20 p-4">
              <p className="text-[11px] text-neutral-400">Classes you can miss</p>
              <p className="text-3xl font-black text-[#FF9500] mt-1">{canMiss(summary.attended, summary.delivered, target)}</p>
            </div>
            <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-4">
              <p className="text-[11px] text-neutral-400">Must attend in a row</p>
              <p className="text-3xl font-black text-red-400 mt-1">{mustAttend(summary.attended, summary.delivered, target)}</p>
            </div>
          </div>
          <p className="text-[11px] text-neutral-600 mt-4">Based on {summary.attended} attended / {summary.delivered} delivered classes.</p>
        </section>
      </div>
    </div>
  )
}
