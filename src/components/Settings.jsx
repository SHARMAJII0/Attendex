import { useState } from 'react'
import { Cloud, Database, LogOut, RotateCcw, Smartphone, Target } from 'lucide-react'
import { isSupabaseConfigured } from '../lib/supabase'
import { resetDemo, setThreshold } from '../lib/store'

export default function Settings({ threshold, onThresholdChange, demo, onSignOut, onReset, onToast }) {
  const [value, setValue] = useState(threshold)

  function save(e) {
    e.preventDefault()
    setThreshold(value)
    onThresholdChange(value)
    onToast(`Target updated to ${value}%`)
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <p className="text-xs text-[#FF9500] font-semibold uppercase tracking-widest">Preferences</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">Settings</h1>
      </div>

      <form onSubmit={save} className="card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Target className="w-4 h-4 text-[#FF9500]" />
          <h3 className="font-bold">Attendance target</h3>
        </div>
        <p className="text-xs text-neutral-400 mb-4">Subjects near this percentage are highlighted, and the "can miss" calculator uses it.</p>
        <div className="flex items-center gap-3">
          <input
            type="number" min={1} max={100} value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-24 bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-3 py-2.5 text-sm text-center font-bold"
          />
          <span className="text-sm text-neutral-500">% required attendance</span>
          <button type="submit" className="ml-auto bg-[#FF9500] hover:bg-[#ff7a00] text-black font-bold text-sm rounded-xl px-4 py-2.5">Save</button>
        </div>
      </form>

      <section className="card p-6">
        <div className="flex items-center gap-2 mb-3">
          {isSupabaseConfigured && !demo ? <Cloud className="w-4 h-4 text-emerald-400" /> : <Database className="w-4 h-4 text-[#FF9500]" />}
          <h3 className="font-bold">Data & sync</h3>
        </div>
        <p className="text-xs text-neutral-400 leading-relaxed">
          {isSupabaseConfigured && !demo
            ? 'Connected to Supabase. Your subjects, attendance logs, and timetable sync across devices.'
            : 'Demo mode — data is stored locally in this browser. Add your Supabase keys in .env and sign in to sync across devices.'}
        </p>
        {demo && (
          <button
            onClick={() => {
              resetDemo()
              onReset()
              onToast('Demo data reset')
            }}
            className="mt-4 flex items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-[#FF9500] border border-[#2a2a2a] rounded-xl px-3.5 py-2.5 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset demo data
          </button>
        )}
      </section>

      <section className="card p-6">
        <div className="flex items-center gap-2 mb-3">
          <Smartphone className="w-4 h-4 text-[#FF9500]" />
          <h3 className="font-bold">Install app</h3>
        </div>
        <p className="text-xs text-neutral-400 leading-relaxed">
          Attendex is installable as a PWA. In Chrome or Edge, use the "Install" / "Add to Home Screen" option in the browser menu for a full-screen experience.
        </p>
      </section>

      <section className="card p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-bold">Session</h3>
            <p className="text-xs text-neutral-500 mt-1">Sign out of this device</p>
          </div>
          <button
            onClick={onSignOut}
            className="flex items-center gap-2 text-xs font-semibold text-red-400 hover:bg-red-500/10 border border-red-500/25 rounded-xl px-4 py-2.5 transition"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </section>
    </div>
  )
}
