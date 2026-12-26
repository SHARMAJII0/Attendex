import { useRef, useState } from 'react'
import { Activity, Cloud, Database, Download, LogOut, RotateCcw, Smartphone, Target, Upload } from 'lucide-react'
import { isSupabaseConfigured } from '../lib/supabase'
import { apiMetrics } from '../lib/metrics'
import { dataCache } from '../lib/cache'
import { safeStorage } from '../lib/safeStorage'
import { exportDemoJSON, importDemoJSON, resetDemo, setThreshold } from '../lib/store'

export default function Settings({ threshold, onThresholdChange, demo, onSignOut, onReset, onToast }) {
  const [value, setValue] = useState(threshold)
  const fileRef = useRef(null)

  function downloadBackup() {
    const blob = new Blob([exportDemoJSON()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `attendex-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    onToast('Backup downloaded')
  }

  async function handleImport(e) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Backup file too large (max 5 MB)')
      importDemoJSON(await file.text())
      onReset()
      onToast('Backup restored')
    } catch (err) {
      onToast(err.message || 'Invalid backup file', 'error')
    } finally {
      e.target.value = ''
    }
  }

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
        <div className="flex flex-wrap gap-2 mt-4">
          {demo && (
            <button
              onClick={() => {
                resetDemo()
                onReset()
                onToast('Demo data reset')
              }}
              className="flex items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-[#FF9500] border border-[#2a2a2a] rounded-xl px-3.5 py-2.5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset demo data
            </button>
          )}
          {demo && (
            <>
              <button onClick={downloadBackup}
                className="flex items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-[#FF9500] border border-[#2a2a2a] rounded-xl px-3.5 py-2.5 transition">
                <Download className="w-3.5 h-3.5" /> Backup JSON
              </button>
              <button onClick={() => fileRef.current?.click()}
                className="flex items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-[#FF9500] border border-[#2a2a2a] rounded-xl px-3.5 py-2.5 transition">
                <Upload className="w-3.5 h-3.5" /> Restore JSON
              </button>
              <input ref={fileRef} type="file" accept="application/json,.json" onChange={handleImport} className="hidden" aria-label="Restore backup JSON" />
            </>
          )}
          <button
            onClick={() => { dataCache.clear(); onToast('Local cache cleared') }}
            className="flex items-center gap-2 text-xs font-semibold text-neutral-400 hover:text-white border border-[#2a2a2a] rounded-xl px-3.5 py-2.5 transition"
          >
            Clear cache
          </button>
        </div>
        {!safeStorage.isPersistent() && (
          <p className="text-[11px] text-amber-400 mt-3">Browser storage is unavailable; data will last only for this session.</p>
        )}
      </section>

      <section className="card p-6">
        <div className="flex items-center gap-2 mb-3">
          <Activity className="w-4 h-4 text-[#FF9500]" />
          <h3 className="font-bold">Performance</h3>
        </div>
        {(() => {
          const p = apiMetrics.percentiles()
          return (
            <>
              <p className="text-xs text-neutral-400">Query latency percentiles (P50 / P95 / P99) for this session.</p>
              <div className="grid grid-cols-3 gap-2 mt-4">
                {['p50', 'p95', 'p99'].map((k) => (
                  <div key={k} className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 text-center">
                    <p className="text-[10px] uppercase tracking-wider text-neutral-500">{k}</p>
                    <p className="text-lg font-bold text-[#FF9500] mt-0.5">{p[k]}<span className="text-xs font-normal text-neutral-500"> ms</span></p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-neutral-600 mt-3">{p.count} traced operations · alerts logged above 4000 ms</p>
            </>
          )
        })()}
      </section>

      <section className="card p-6">
        <div className="flex items-center gap-4">
          <picture className="shrink-0">
            <source srcSet="/icon-192.webp" type="image/webp" />
            <img src="/favicon.svg" alt="Attendex app icon" width={56} height={56} loading="lazy" decoding="async"
              className="w-14 h-14 rounded-2xl" />
          </picture>
          <div>
            <h3 className="font-bold">Install app</h3>
            <p className="text-xs text-neutral-400 leading-relaxed mt-1">
              Attendex is installable as a PWA. In Chrome or Edge, use "Install" / "Add to Home Screen" for a full-screen experience.
            </p>
          </div>
        </div>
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
