import { useCallback, useEffect, useRef, useState } from 'react'
import { WifiOff } from 'lucide-react'
import AuthScreen from './components/AuthScreen'
import Layout from './components/Layout'
import Dashboard from './components/Dashboard'
import Subjects from './components/Subjects'
import Timetable from './components/Timetable'
import Analytics from './components/Analytics'
import Settings from './components/Settings'
import { DashboardSkeleton } from './components/Skeleton'
import { useOnlineStatus } from './lib/hooks'
import { logger } from './lib/logger'
import { getSession, getThreshold, isDemoMode, loadData, onAuthChange, signOut } from './lib/store'

const EMPTY = { subjects: [], entries: [], timetable: [], totalEntries: 0, hasMore: false, summary: null }

export default function App() {
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [tab, setTab] = useState('dashboard')
  const [data, setData] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [threshold, setThresholdState] = useState(getThreshold())
  const [toast, setToast] = useState(null)
  const online = useOnlineStatus()
  const mounted = useRef(true)

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() })
  }, [])

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    let alive = true
    getSession().then(({ user: u }) => {
      if (!alive) return
      setUser(u)
      setAuthReady(true)
    })
    const unsub = onAuthChange((u) => {
      if (!alive) return
      setUser(u)
      setAuthReady(true)
    })
    return () => { alive = false; unsub() }
  }, [])

  const refresh = useCallback(async (u = user) => {
    if (!u) return setData(EMPTY)
    setLoading(true)
    try {
      setData(await loadData(u))
    } catch (err) {
      notify(err.message || 'Failed to load data', 'error')
    } finally {
      if (mounted.current) setLoading(false)
    }
  }, [user, notify])

  useEffect(() => {
    if (user) refresh(user)
    else setData(EMPTY)
  }, [user, refresh])

  /** Optimistic mutation with automatic rollback on failure. */
  const mutate = useCallback(async (fn, optimistic) => {
    const snapshot = data
    if (optimistic) setData(optimistic(snapshot))
    try {
      await fn()
      await refresh()
    } catch (err) {
      setData(snapshot)
      logger.warn('mutation_rolled_back', { error: err?.message || 'unknown' })
      notify(err.message || 'Could not save changes', 'error')
      throw err
    }
  }, [data, refresh, notify])

  async function handleSignOut() {
    await signOut()
    setUser(null)
    setTab('dashboard')
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 rounded-xl bg-[#FF9500] flex items-center justify-center animate-pulse">
          <span className="text-black font-black text-sm">a</span>
        </div>
      </div>
    )
  }

  if (!user) return <AuthScreen onAuthenticated={setUser} />

  const demo = isDemoMode()
  const shared = { data, user, threshold, onRefresh: refresh, onToast: notify, mutate, setTab }

  return (
    <Layout tab={tab} setTab={setTab} user={user} demo={demo} onSignOut={handleSignOut}>
      {!online && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-amber-500/10 border border-amber-500/25 px-4 py-2.5 text-xs text-amber-300">
          <WifiOff className="w-4 h-4 shrink-0" />
          You're offline. Changes will fail until your connection returns.
        </div>
      )}
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div key={tab} className="animate-in">
          {tab === 'dashboard' && <Dashboard {...shared} />}
          {tab === 'subjects' && <Subjects {...shared} />}
          {tab === 'timetable' && <Timetable {...shared} />}
          {tab === 'analytics' && <Analytics {...shared} />}
          {tab === 'settings' && (
            <Settings
              threshold={threshold}
              onThresholdChange={setThresholdState}
              demo={demo}
              onSignOut={handleSignOut}
              onReset={() => refresh(user)}
              onToast={notify}
            />
          )}
        </div>
      )}

      {toast && (
        <div
          className={`fixed z-50 bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-2xl border animate-in whitespace-nowrap max-w-[90vw] truncate ${
            toast.type === 'error'
              ? 'bg-red-950 text-red-200 border-red-500/30'
              : 'bg-[#1c1c1c] text-white border-[#FF9500]/30'
          }`}
          role="status"
        >
          {toast.message}
        </div>
      )}
    </Layout>
  )
}
