import { BarChart3, CalendarDays, Check, LayoutDashboard, LogOut, Settings, BookOpen } from 'lucide-react'

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'subjects', label: 'Subjects', icon: BookOpen },
  { id: 'timetable', label: 'Timetable', icon: CalendarDays },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
]

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-8 h-8 rounded-lg bg-[#FF9500] flex items-center justify-center shrink-0">
        <Check className="w-5 h-5 text-white" strokeWidth={3} />
      </div>
      <span className="text-xl font-black tracking-tighter brand-text">attendex.</span>
    </div>
  )
}

export default function Layout({ tab, setTab, user, demo, onSignOut, children }) {
  return (
    <div className="min-h-screen glow">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-[#222] bg-[#0d0d0d] px-4 py-6 z-20">
        <div className="px-2 mb-10"><Brand /></div>
        <nav className="space-y-1 flex-1">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                tab === id ? 'bg-[#FF9500]/12 text-[#FF9500]' : 'text-neutral-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              {label}
            </button>
          ))}
        </nav>
        <div className="border-t border-[#222] pt-4">
          <div className="px-2 mb-3 min-w-0">
            <p className="text-xs font-semibold text-neutral-200 truncate">{demo ? 'Demo student' : user?.email}</p>
            <p className="text-[11px] text-neutral-500 mt-0.5">{demo ? 'Local preview data' : 'Synced with Supabase'}</p>
          </div>
          <button
            onClick={onSignOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-neutral-400 hover:bg-white/5 hover:text-red-400 transition"
          >
            <LogOut className="w-[18px] h-[18px]" /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="md:hidden sticky top-0 z-20 backdrop-blur-xl bg-[#0a0a0a]/85 border-b border-[#222] px-4 py-3.5 flex items-center justify-between">
        <Brand />
        <button onClick={onSignOut} aria-label="Sign out" className="p-2 text-neutral-400 hover:text-red-400">
          <LogOut className="w-5 h-5" />
        </button>
      </header>

      <main className="md:pl-60">
        <div className="max-w-5xl mx-auto px-4 pt-6 pb-28 md:py-10 md:px-8 animate-in">
          {children}
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0d0d0d]/95 backdrop-blur-xl border-t border-[#222] px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="flex justify-around">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex flex-col items-center gap-1 px-2 py-1 text-[10px] font-medium rounded-xl transition ${
                tab === id ? 'text-[#FF9500]' : 'text-neutral-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
