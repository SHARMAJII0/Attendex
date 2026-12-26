import { useRef, useState } from 'react'
import { ArrowRight, Check, Loader2, Sparkles } from 'lucide-react'
import { signIn, signUp, enableDemoMode } from '../lib/store'
import { isSupabaseConfigured } from '../lib/supabase'

const COOLDOWN_MS = 5000

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(false)
  const lastSubmit = useRef(0)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    const now = Date.now()
    if (now - lastSubmit.current < 1000 || cooldown) return // client-side debounce + cooldown
    lastSubmit.current = now

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter a valid email address.')
    if (password.length < 8) return setError('Use a password with at least 8 characters.')

    setBusy(true)
    try {
      if (mode === 'signup') {
        const user = await signUp(email, password)
        if (!user) setNotice('Check your inbox to confirm your email, then sign in.')
        else onAuthenticated(user)
      } else {
        const user = await signIn(email, password)
        onAuthenticated(user)
      }
    } catch (err) {
      const msg = err.message || 'Something went wrong'
      setError(msg)
      // Brief client-side cooldown against brute-force / repeated failed attempts
      if (/invalid|rate|too many|failed/i.test(msg)) {
        setCooldown(true)
        setTimeout(() => setCooldown(false), COOLDOWN_MS)
      }
    } finally {
      setBusy(false)
    }
  }

  function handleDemo() {
    enableDemoMode()
    onAuthenticated({ id: 'demo', email: 'demo@attendex.app' })
  }

  return (
    <div className="min-h-screen glow flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md animate-in">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-[#FF9500] flex items-center justify-center shadow-[0_12px_40px_#ff950040] mb-4">
            <Check className="w-8 h-8 text-white" strokeWidth={3} />
          </div>
          <h1 className="text-4xl font-black tracking-tighter brand-text">attendex.</h1>
          <p className="text-sm text-neutral-400 mt-2">Your smart attendance companion</p>
        </div>

        <div className="card p-6 sm:p-8">
          <div className="flex gap-1 p-1 bg-[#0e0e0e] rounded-xl border border-[#222] mb-6">
            {['signin', 'signup'].map((m) => (
              <button key={m} type="button" onClick={() => { setMode(m); setError(''); setNotice('') }}
                className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
                  mode === m ? 'bg-[#262626] text-white' : 'text-neutral-500 hover:text-neutral-300'
                }`}>
                {m === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-neutral-400 mb-1.5">Email</label>
              <input id="email" type="email" autoComplete="email" required value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu"
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-4 py-3 text-sm text-white placeholder:text-neutral-600" />
            </div>
            <div>
              <label htmlFor="password" className="block text-xs font-medium text-neutral-400 mb-1.5">Password</label>
              <input id="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full bg-[#0e0e0e] border border-[#2a2a2a] rounded-xl px-4 py-3 text-sm text-white placeholder:text-neutral-600" />
            </div>

            {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2" role="alert">{error}</p>}
            {notice && <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2" role="status">{notice}</p>}

            <button type="submit" disabled={busy || cooldown}
              className="w-full flex items-center justify-center gap-2 bg-[#FF9500] hover:bg-[#ff7a00] disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold text-sm rounded-xl py-3 transition">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <>
                {mode === 'signin' ? 'Sign in' : 'Create account'}
                <ArrowRight className="w-4 h-4" />
              </>}
            </button>
          </form>

          <div className="flex items-center gap-3 my-5 text-[11px] text-neutral-600">
            <span className="h-px flex-1 bg-[#262626]" /> OR <span className="h-px flex-1 bg-[#262626]" />
          </div>

          <button type="button" onClick={handleDemo}
            className="w-full flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-200 font-semibold text-sm rounded-xl py-3 transition">
            <Sparkles className="w-4 h-4 text-[#FF9500]" />
            Explore demo mode
          </button>

          {!isSupabaseConfigured && (
            <p className="text-[11px] text-neutral-500 text-center mt-4 leading-relaxed">
              Set <code className="text-[#FF9500]">VITE_SUPABASE_URL</code> and{' '}
              <code className="text-[#FF9500]">VITE_SUPABASE_ANON_KEY</code> in <code>.env</code> to enable sign-in and cloud sync.
            </p>
          )}
        </div>
        <p className="text-center text-[11px] text-neutral-600 mt-6">Track every subject. Never guess your percentage.</p>
      </div>
    </div>
  )
}
