import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react'
import type { DB, Result, Role, User } from './types'
import { emptyDB, makeSeed } from './seed'
import { audit, uname } from './ops'
import { uid } from './utils'
import { api, apiMode, getToken, loadAll, setToken } from './api'

const KEY = 'veripay_db_v1'
const SKEY = 'veripay_session_v1'

function load(): DB {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) } catch {}
  return makeSeed()
}
type Toast = { id: string; kind: 'ok' | 'err'; text: string }
type Auth = Result & { need2fa?: boolean }
interface Ctx {
  db: DB; me: User | null; toasts: Toast[]; ready: boolean
  act: (fn: (d: DB, me: User) => Result, opts?: { silent?: boolean }) => Result
  /** Runs against the server when connected, otherwise against the local demo data. */
  run: (local: (d: DB, me: User) => Result, remote?: () => Promise<any>, okMsg?: string) => Promise<Result>
  login: (email: string, password: string, code?: string) => Promise<Auth>
  signup: (f: { name: string; email: string; password: string; role: Role; business?: string; city?: string }) => Promise<Result>
  verifyEmail: (email: string, code: string) => Promise<Result>
  resetPassword: (email: string) => Promise<Result>
  logout: () => void
  toast: (text: string, kind?: 'ok' | 'err') => void
  dismiss: (id: string) => void
  resetDemo: () => void
}
const C = createContext<Ctx>(null as any)
export const useStore = () => useContext(C)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(() => (apiMode ? emptyDB() : load()))
  const [meId, setMeId] = useState<string | null>(() => (apiMode ? null : localStorage.getItem(SKEY)))
  const [toasts, setToasts] = useState<Toast[]>([])
  const [ready, setReady] = useState(!apiMode || !getToken())

  useEffect(() => { if (!apiMode) try { localStorage.setItem(KEY, JSON.stringify(db)) } catch {} }, [db])
  useEffect(() => { if (!apiMode) meId ? localStorage.setItem(SKEY, meId) : localStorage.removeItem(SKEY) }, [meId])
  useEffect(() => {
    if (apiMode) return
    const h = (e: StorageEvent) => { if (e.key === KEY && e.newValue) setDb(JSON.parse(e.newValue)) }
    window.addEventListener('storage', h); return () => window.removeEventListener('storage', h)
  }, [])

  const me = useMemo(() => db.users.find(u => u.id === meId) || null, [db, meId])
  const dismiss = useCallback((id: string) => setToasts(t => t.filter(x => x.id !== id)), [])
  const toast = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    const id = uid('t'); setToasts(t => [...t.slice(-3), { id, kind, text }]); setTimeout(() => dismiss(id), 4500)
  }, [dismiss])

  const dropSession = useCallback(() => { setToken(null); setMeId(null); setDb(emptyDB()) }, [])
  const refresh = useCallback(async () => {
    try {
      const r = await loadAll()
      setDb(prev => ({ ...prev, users: r.users, txs: r.txs, invoices: r.invoices, requests: r.requests, settlements: r.settlements }))
      setMeId(r.me.id)
    } catch (e: any) {
      if (e.status === 401) dropSession(); else toast(e.message || 'Could not load data from the server.', 'err')
    }
  }, [dropSession, toast])
  useEffect(() => { if (apiMode && getToken()) refresh().finally(() => setReady(true)) }, [])

  const act: Ctx['act'] = (fn, opts) => {
    if (!me) return { ok: false, error: 'Please sign in again.' }
    const draft: DB = JSON.parse(JSON.stringify(db))
    const r = fn(draft, draft.users.find(u => u.id === me.id)!)
    if (r.ok) { setDb(draft); if (r.msg && !opts?.silent) toast(r.msg) } else toast(r.error!, 'err')
    return r
  }
  const run: Ctx['run'] = async (local, remote, okMsg) => {
    if (!apiMode || !remote) return act(local)
    try {
      const data = await remote(); await refresh(); if (okMsg) toast(okMsg)
      return { ok: true, data, msg: okMsg }
    } catch (e: any) {
      if (e.status === 401) { dropSession(); toast('Your session expired. Sign in again.', 'err') } else toast(e.message, 'err')
      return { ok: false, error: e.message }
    }
  }

  const login: Ctx['login'] = async (email, password, code) => {
    if (apiMode) {
      try {
        const r = await api.post('/auth/login', { email, password, code })
        setToken(r.token); await refresh(); return { ok: true }
      } catch (e: any) { return { ok: false, error: e.message, need2fa: /two-factor/i.test(e.message) } }
    }
    const u = db.users.find(x => x.email.toLowerCase() === email.trim().toLowerCase())
    if (!u || u.password !== password) return { ok: false, error: 'Email or password is incorrect.' }
    if (u.status === 'suspended') return { ok: false, error: 'This account is suspended. Contact support@veripay.demo.' }
    if (!u.emailVerified) return { ok: false, error: 'Verify your email first. Use the Verify email page with code 123456.' }
    if (u.twoFA && code !== '123456') return { ok: false, error: code ? 'Incorrect code. Use 123456 in this demo.' : 'Enter your two-factor code.', need2fa: true }
    const d: DB = JSON.parse(JSON.stringify(db)); const sid = uid('s')
    d.sessions.unshift({ id: sid, userId: u.id, device: navigator.userAgent.includes('Mobile') ? 'Mobile browser' : 'Desktop browser', ip: '10.0.' + Math.floor(Math.random() * 200) + '.' + Math.floor(Math.random() * 250), at: Date.now() })
    d.logins.unshift({ id: uid('l'), userId: u.id, at: Date.now(), ok: true, device: 'Browser', ip: d.sessions[0].ip })
    audit(d, u.name, 'Signed in', ''); setDb(d); setMeId(u.id); sessionStorage.setItem('veripay_sid', sid)
    return { ok: true }
  }
  const logout = () => {
    if (apiMode) return dropSession()
    const sid = sessionStorage.getItem('veripay_sid')
    if (me) { const d: DB = JSON.parse(JSON.stringify(db)); d.sessions = d.sessions.filter(s => s.id !== sid); audit(d, me.name, 'Signed out', ''); setDb(d) }
    setMeId(null)
  }
  const signup: Ctx['signup'] = async f => {
    const email = f.email.trim().toLowerCase()
    if (!f.name.trim()) return { ok: false, error: 'Enter your name.' }
    if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: 'Enter a valid email address.' }
    if (f.password.length < 8 || !/\d/.test(f.password) || !/[A-Za-z]/.test(f.password)) return { ok: false, error: 'Password needs 8+ characters with letters and numbers.' }
    if (f.role === 'merchant' && !f.business?.trim()) return { ok: false, error: 'Enter your business name.' }
    if (apiMode) {
      try { const r = await api.post('/auth/register', { ...f, email }); return { ok: true, msg: r.message } }
      catch (e: any) { return { ok: false, error: e.message } }
    }
    if (db.users.some(u => u.email === email)) return { ok: false, error: 'An account with this email already exists.' }
    const d: DB = JSON.parse(JSON.stringify(db))
    d.users.push({ id: uid('u_'), name: f.name.trim(), email, password: f.password, role: f.role, business: f.role === 'merchant' ? f.business!.trim() : undefined, city: f.city, balance: 0, status: 'active', kyc: 'not_submitted', twoFA: false, emailVerified: false, created: Date.now() })
    audit(d, f.name, 'Account created', f.role); setDb(d)
    return { ok: true, msg: 'Account created. Verify your email to continue.' }
  }
  const verifyEmail: Ctx['verifyEmail'] = async (email, code) => {
    if (apiMode) {
      try { const r = await api.post('/auth/verify-email', { email, code }); return { ok: true, msg: r.message } }
      catch (e: any) { return { ok: false, error: e.message } }
    }
    if (code !== '123456') return { ok: false, error: 'Incorrect code. In this demo the code is 123456.' }
    const d: DB = JSON.parse(JSON.stringify(db)); const u = d.users.find(x => x.email === email.trim().toLowerCase())
    if (!u) return { ok: false, error: 'No account found for this email.' }
    u.emailVerified = true; setDb(d); return { ok: true, msg: 'Email verified. You can sign in now.' }
  }
  const resetPassword: Ctx['resetPassword'] = async email => {
    if (apiMode) return { ok: false, error: 'Password reset is not available on the live server yet. Use a demo account or sign up again.' }
    const u = db.users.find(x => x.email === email.trim().toLowerCase())
    if (!u) return { ok: false, error: 'No account found for this email.' }
    const d: DB = JSON.parse(JSON.stringify(db)); d.users.find(x => x.id === u.id)!.password = 'Reset@1234'; setDb(d)
    return { ok: true, msg: 'Demo reset done. Your temporary password is Reset@1234.' }
  }
  const resetDemo = () => { setDb(makeSeed()); setMeId(null); toast('Demo data reset to the original sample set.') }

  return <C.Provider value={{ db, me, toasts, ready, act, run, login, signup, verifyEmail, resetPassword, logout, toast, dismiss, resetDemo }}>{children}</C.Provider>
}
export { uname }
