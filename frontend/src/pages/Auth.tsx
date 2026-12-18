import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store'
import { DemoBanner, Field, Logo, Toasts } from '../components/ui'
import { ROLE_LABEL } from '../lib/utils'
import { DEMO_ACCOUNTS } from '../lib/seed'
import { apiMode } from '../lib/api'

function Shell({ title, sub, children }: { title: string; sub?: string; children: any }) {
  return (
    <div className="min-h-full flex flex-col">
      <DemoBanner />
      <div className="flex-1 grid lg:grid-cols-[1.05fr_1fr]">
        <div className="hidden lg:flex bg-navy text-white p-12 flex-col justify-between">
          <Logo light />
          <div className="max-w-md">
            <h1 className="!text-white text-3xl leading-tight font-semibold">Payments between businesses, with the controls a regulator would ask about.</h1>
            <p className="text-white/70 mt-4 text-sm leading-relaxed">VeriPay is a classroom prototype of a Pakistani B2B payment gateway and e-money institution. Wallets, KYC checks, AML alerts and risk reporting all run on simulated data.</p>
          </div>
          <p className="text-xs text-white/50">Information Technology University, Lahore · Business Law project</p>
        </div>
        <div className="flex items-center justify-center p-5 sm:p-10">
          <div className="w-full max-w-md">
            <div className="lg:hidden mb-6"><Logo /></div>
            <h1 className="text-2xl">{title}</h1>{sub && <p className="text-sm text-muted mt-1 mb-6">{sub}</p>}
            {children}
          </div>
        </div>
      </div>
      <Toasts />
    </div>
  )
}

export function Login() {
  const { login, me, db, toast } = useStore(); const nav = useNavigate(); const loc: any = useLocation()
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [code, setCode] = useState(''); const [need, setNeed] = useState(false)
  if (me) return <Navigate to={loc.state?.next || '/dashboard'} replace />
  const [busy, setBusy] = useState(false)
  const submit = async (e?: any, em = email, p = pw) => {
    e?.preventDefault(); setBusy(true); const r = await login(em, p, code); setBusy(false)
    if (r.ok) nav(loc.state?.next || '/dashboard'); else { toast(r.error!, 'err'); if (r.need2fa) setNeed(true) }
  }
  const demo = apiMode ? DEMO_ACCOUNTS : db.users.filter(u => u.emailVerified && u.status === 'active' && !u.id.startsWith('u_zain')).slice(0, 8).map(u => ({ name: u.business || u.name, role: ROLE_LABEL[u.role], email: u.email, password: u.password }))
  return (
    <Shell title="Sign in" sub="Use a demo account below or your own.">
      <form onSubmit={submit}>
        <Field label="Email"><input className="input" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></Field>
        <Field label="Password"><input className="input" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} required /></Field>
        {need && <Field label="Two-factor code" hint="Demo code: 123456"><input className="input" inputMode="numeric" value={code} onChange={e => setCode(e.target.value)} autoFocus /></Field>}
        <button className="btn-primary w-full mt-1" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <div className="flex justify-between text-sm mt-3"><Link className="text-teal" to="/forgot">Forgot password?</Link><span className="text-muted">New here? <Link className="text-teal" to="/signup">Create account</Link></span></div>
      <div className="mt-8 border-t border-line pt-5">
        <div className="text-xs text-muted mb-2">Demo accounts · password Demo@1234 · click to sign in</div>
        <div className="grid sm:grid-cols-2 gap-2">
          {demo.map(u => (
            <button key={u.email} disabled={busy} onClick={() => submit(null, u.email, u.password)} className="text-left rounded-md border border-line bg-white px-3 py-2 hover:border-teal">
              <div className="text-sm font-medium text-navy">{u.name}</div><div className="text-xs text-muted">{u.role}</div>
            </button>))}
        </div>
      </div>
    </Shell>
  )
}

export function Signup() {
  const { signup, toast } = useStore(); const nav = useNavigate()
  const [f, setF] = useState<any>({ name: '', email: '', password: '', role: 'buyer', business: '', city: '' }); const set = (k: string, v: any) => setF({ ...f, [k]: v })
  const submit = async (e: any) => { e.preventDefault(); const r = await signup(f); if (r.ok) { toast(r.msg!); nav('/verify', { state: { email: f.email } }) } else toast(r.error!, 'err') }
  return (
    <Shell title="Create your account" sub="Choose how you will use VeriPay.">
      <div className="grid grid-cols-2 gap-2 mb-4" role="radiogroup" aria-label="Account type">
        {[['buyer', 'Individual buyer', 'Buy from businesses'], ['merchant', 'Business / merchant', 'Sell, invoice and get paid']].map(([v, t, s]) => (
          <button type="button" role="radio" aria-checked={f.role === v} key={v} onClick={() => set('role', v)} className={`text-left rounded-md border px-3 py-2.5 ${f.role === v ? 'border-teal bg-teal-50' : 'border-line bg-white'}`}><div className="text-sm font-medium text-navy">{t}</div><div className="text-xs text-muted">{s}</div></button>))}
      </div>
      <form onSubmit={submit}>
        <Field label="Full name"><input className="input" value={f.name} onChange={e => set('name', e.target.value)} required /></Field>
        {f.role === 'merchant' && <Field label="Business name"><input className="input" value={f.business} onChange={e => set('business', e.target.value)} required /></Field>}
        <div className="grid grid-cols-2 gap-3"><Field label="Email"><input className="input" type="email" value={f.email} onChange={e => set('email', e.target.value)} required /></Field><Field label="City"><input className="input" value={f.city} onChange={e => set('city', e.target.value)} /></Field></div>
        <Field label="Password" hint="8+ characters with letters and numbers"><input className="input" type="password" autoComplete="new-password" value={f.password} onChange={e => set('password', e.target.value)} required /></Field>
        <button className="btn-primary w-full">Create account</button>
      </form>
      <p className="text-sm text-muted mt-4">Already registered? <Link className="text-teal" to="/login">Sign in</Link></p>
    </Shell>
  )
}

export function Verify() {
  const { verifyEmail, toast } = useStore(); const nav = useNavigate(); const loc: any = useLocation()
  const [email, setEmail] = useState(loc.state?.email || ''); const [code, setCode] = useState('')
  return (
    <Shell title="Verify your email" sub="We would email you a code. In this demo, no email is sent: the code is 123456.">
      <form onSubmit={async e => { e.preventDefault(); const r = await verifyEmail(email, code); if (r.ok) { toast(r.msg!); nav('/login') } else toast(r.error!, 'err') }}>
        <Field label="Email"><input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} required /></Field>
        <Field label="Verification code"><input className="input" inputMode="numeric" value={code} onChange={e => setCode(e.target.value)} required /></Field>
        <button className="btn-primary w-full">Verify email</button>
      </form>
    </Shell>
  )
}

export function Forgot() {
  const { resetPassword, toast } = useStore(); const [email, setEmail] = useState('')
  return (
    <Shell title="Reset password" sub="Demo behaviour: the password is reset immediately to a temporary one.">
      <form onSubmit={async e => { e.preventDefault(); const r = await resetPassword(email); r.ok ? toast(r.msg!) : toast(r.error!, 'err') }}>
        <Field label="Email"><input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} required /></Field>
        <button className="btn-primary w-full">Reset password</button>
      </form>
      <p className="text-sm mt-4"><Link className="text-teal" to="/login">Back to sign in</Link></p>
    </Shell>
  )
}
