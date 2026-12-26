import { useMemo, useState } from 'react'
import { Calculator } from 'lucide-react'
import { canMiss, projectPercent, summarize } from '../lib/attendance'

/** Interactive "can I take leave?" simulator for students. */
export default function AttendancePlanner({ entries, threshold }) {
  const summary = summarize(entries)
  const [upcoming, setUpcoming] = useState(10)
  const [attend, setAttend] = useState(8)

  const attendedNext = Math.min(attend, upcoming)
  const projected = useMemo(
    () => projectPercent(summary.attended, summary.delivered, attendedNext, upcoming),
    [summary.attended, summary.delivered, attendedNext, upcoming],
  )
  const willMiss = upcoming - attendedNext
  const safe = projected >= threshold

  return (
    <section className="card p-6">
      <div className="flex items-center gap-2 mb-1">
        <Calculator className="w-4 h-4 text-[#FF9500]" />
        <h3 className="font-bold">Leave planner</h3>
      </div>
      <p className="text-xs text-neutral-500 mb-5">Simulate upcoming classes before taking leave</p>

      <div className="space-y-4">
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-neutral-400">Upcoming classes</span>
            <span className="font-bold text-white">{upcoming}</span>
          </div>
          <input type="range" min={1} max={30} value={upcoming} onChange={(e) => setUpcoming(Number(e.target.value))}
            className="w-full accent-[#FF9500]" aria-label="Upcoming classes" />
        </div>
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-neutral-400">Classes you'll attend</span>
            <span className="font-bold text-white">{attendedNext} <span className="text-neutral-500 font-normal">(skip {willMiss})</span></span>
          </div>
          <input type="range" min={0} max={upcoming} value={attendedNext} onChange={(e) => setAttend(Number(e.target.value))}
            className="w-full accent-[#FF9500]" aria-label="Classes you will attend" />
        </div>
      </div>

      <div className={`mt-5 rounded-2xl p-4 border ${safe ? 'bg-emerald-500/8 border-emerald-500/20' : 'bg-red-500/8 border-red-500/20'}`}>
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-neutral-400">Projected attendance</span>
          <span className={`text-2xl font-black ${safe ? 'text-emerald-400' : 'text-red-400'}`}>{projected}%</span>
        </div>
        <p className="text-[11px] mt-1.5" style={{ color: safe ? '#a7f3d0' : '#fecaca' }}>
          {safe
            ? `Safe — stays above your ${threshold}% target. You can currently miss ${canMiss(summary.attended, summary.delivered, threshold)} more.`
            : `Below ${threshold}% — attend ${Math.min(upcoming, attendedNext + 1)} of ${upcoming} instead.`}
        </p>
      </div>
    </section>
  )
}
