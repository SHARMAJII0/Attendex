import { useCallback, useEffect, useState } from 'react'
import AuthScreen from './components/AuthScreen'
import Layout from './components/Layout'
import Dashboard from './components/Dashboard'
import Subjects from './components/Subjects'
import Timetable from './components/Timetable'
import Analytics from './components/Analytics'
import Settings from './components/Settings'
import { getSession, getThreshold, isDemoMode, loadData, onAuthChange, signOut } from './lib/store'

const EMPTY = { subjects: [], entries: [], timetable: [] }

export default function App() {
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [tab, setTab] = useState('dashboard')
  const [data, setData] = useState(EMPTY)
  const [loading, setLoading] = useState(false)
  const [threshold, setThresholdState] = useState(getThreshold())
  const [toast, setToast] = useState(null)

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() })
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
      setLoading(false)
    }
  }, [user, notify])

  useEffect(() => {
    if (user) refresh(user)
    else setData(EMPTY)
  }, [user, refresh])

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
  const shared = { data, user, threshold, onRefresh: refresh, onToast: notify, setTab }

  return (
    <Layout tab={tab} setTab={setTab} user={user} demo={demo} onSignOut={handleSignOut}>
      {loading ? (
        <div className="py-20 text-center text-sm text-neutral-500">Loading your attendance…</div>
      ) : (
        <>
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
        </>
      )}

      {toast && (
        <div
          className={`fixed z-50 bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-2xl border animate-in whitespace-nowrap ${
            toast.type === 'error'
              ? 'bg-red-950 text-red-200 border-red-500/30'
              : 'bg-[#1c1c1c] text-white border-[#FF9500]/30'
          }`}
        >
          {toast.message}
        </div>
      )}
    </Layout>
  )
}
