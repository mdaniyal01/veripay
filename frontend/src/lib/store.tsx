import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react'
import type { DB, Result, Role, User } from './types'
import { makeSeed } from './seed'
import { audit, uname } from './ops'
import { uid } from './utils'

const KEY = 'veripay_db_v1'
const SKEY = 'veripay_session_v1'

function load(): DB {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) } catch {}
  return makeSeed()
}
type Toast = { id: string; kind: 'ok' | 'err'; text: string }
interface Ctx {
  db: DB; me: User | null; toasts: Toast[]
  act: (fn: (d: DB, me: User) => Result, opts?: { silent?: boolean }) => Result
  login: (email: string, password: string, code?: string) => Result & { need2fa?: boolean }
  signup: (f: { name: string; email: string; password: string; role: Role; business?: string; city?: string }) => Result
  verifyEmail: (email: string, code: string) => Result
  resetPassword: (email: string) => Result
  logout: () => void
  toast: (text: string, kind?: 'ok' | 'err') => void
  dismiss: (id: string) => void
  resetDemo: () => void
}
const C = createContext<Ctx>(null as any)
export const useStore = () => useContext(C)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(load)
  const [meId, setMeId] = useState<string | null>(() => localStorage.getItem(SKEY))
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(db)) } catch {} }, [db])
  useEffect(() => { meId ? localStorage.setItem(SKEY, meId) : localStorage.removeItem(SKEY) }, [meId])
  // keep tabs in sync
  useEffect(() => {
    const h = (e: StorageEvent) => { if (e.key === KEY && e.newValue) setDb(JSON.parse(e.newValue)) }
    window.addEventListener('storage', h); return () => window.removeEventListener('storage', h)
  }, [])

  const me = useMemo(() => db.users.find(u => u.id === meId) || null, [db, meId])

  const dismiss = useCallback((id: string) => setToasts(t => t.filter(x => x.id !== id)), [])
  const toast = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    const id = uid('t'); setToasts(t => [...t.slice(-3), { id, kind, text }]); setTimeout(() => dismiss(id), 4500)
  }, [dismiss])

  const act: Ctx['act'] = (fn, opts) => {
    if (!me) return { ok: false, error: 'Please sign in again.' }
    const draft: DB = JSON.parse(JSON.stringify(db))
    const r = fn(draft, draft.users.find(u => u.id === me.id)!)
    if (r.ok) { setDb(draft); if (r.msg && !opts?.silent) toast(r.msg) } else toast(r.error, 'err')
    return r
  }

  const login: Ctx['login'] = (email, password, code) => {
    const u = db.users.find(x => x.email.toLowerCase() === email.trim().toLowerCase())
    if (!u || u.password !== password) return { ok: false, error: 'Email or password is incorrect.' }
    if (u.status === 'suspended') return { ok: false, error: 'This account is suspended. Contact support@veripay.demo.' }
    if (!u.emailVerified) return { ok: false, error: 'Verify your email first. Use the Verify email page with code 123456.' }
    if (u.twoFA && code !== '123456') return { ok: false, error: code ? 'Incorrect code. Use 123456 in this demo.' : 'Enter your two-factor code.', need2fa: true }
    const d: DB = JSON.parse(JSON.stringify(db))
    const sid = uid('s')
    d.sessions.unshift({ id: sid, userId: u.id, device: navigator.userAgent.includes('Mobile') ? 'Mobile browser' : 'Desktop browser', ip: '10.0.' + Math.floor(Math.random() * 200) + '.' + Math.floor(Math.random() * 250), at: Date.now() })
    d.logins.unshift({ id: uid('l'), userId: u.id, at: Date.now(), ok: true, device: 'Browser', ip: d.sessions[0].ip })
    audit(d, u.name, 'Signed in', ''); setDb(d); setMeId(u.id); sessionStorage.setItem('veripay_sid', sid)
    return { ok: true }
  }
  const logout = () => {
    const sid = sessionStorage.getItem('veripay_sid')
    if (me) { const d: DB = JSON.parse(JSON.stringify(db)); d.sessions = d.sessions.filter(s => s.id !== sid); audit(d, me.name, 'Signed out', ''); setDb(d) }
    setMeId(null)
  }
  const signup: Ctx['signup'] = f => {
    const email = f.email.trim().toLowerCase()
    if (!f.name.trim()) return { ok: false, error: 'Enter your name.' }
    if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: 'Enter a valid email address.' }
    if (f.password.length < 8 || !/\d/.test(f.password) || !/[A-Za-z]/.test(f.password)) return { ok: false, error: 'Password needs 8+ characters with letters and numbers.' }
    if (db.users.some(u => u.email === email)) return { ok: false, error: 'An account with this email already exists.' }
    if (f.role === 'merchant' && !f.business?.trim()) return { ok: false, error: 'Enter your business name.' }
    const d: DB = JSON.parse(JSON.stringify(db))
    d.users.push({ id: uid('u_'), name: f.name.trim(), email, password: f.password, role: f.role, business: f.role === 'merchant' ? f.business!.trim() : undefined, city: f.city, balance: 0, status: 'active', kyc: 'not_submitted', twoFA: false, emailVerified: false, created: Date.now() })
    audit(d, f.name, 'Account created', f.role); setDb(d)
    return { ok: true, msg: 'Account created. Verify your email to continue.' }
  }
  const verifyEmail: Ctx['verifyEmail'] = (email, code) => {
    if (code !== '123456') return { ok: false, error: 'Incorrect code. In this demo the code is 123456.' }
    const d: DB = JSON.parse(JSON.stringify(db)); const u = d.users.find(x => x.email === email.trim().toLowerCase())
    if (!u) return { ok: false, error: 'No account found for this email.' }
    u.emailVerified = true; setDb(d); return { ok: true, msg: 'Email verified. You can sign in now.' }
  }
  const resetPassword: Ctx['resetPassword'] = email => {
    const u = db.users.find(x => x.email === email.trim().toLowerCase())
    if (!u) return { ok: false, error: 'No account found for this email.' }
    const d: DB = JSON.parse(JSON.stringify(db)); d.users.find(x => x.id === u.id)!.password = 'Reset@1234'; setDb(d)
    return { ok: true, msg: 'Demo reset done. Your temporary password is Reset@1234.' }
  }
  const resetDemo = () => { setDb(makeSeed()); setMeId(null); toast('Demo data reset to the original sample set.') }

  return <C.Provider value={{ db, me, toasts, act, login, signup, verifyEmail, resetPassword, logout, toast, dismiss, resetDemo }}>{children}</C.Provider>
}
export { uname }
