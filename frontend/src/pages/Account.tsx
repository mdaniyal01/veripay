import { useState } from 'react'
import { useStore } from '../lib/store'
import { Badge, Card, DataTable, Field, Modal, PageHead, Tabs, Confirm } from '../components/ui'
import { changePassword, dataRequest, reportIncident, setConsent } from '../lib/ops'
import { dt, dtt, ROLE_LABEL } from '../lib/utils'

const CONSENTS: [string, string, string, boolean][] = [
  ['essential', 'Essential processing', 'Needed to run your wallet, payments and orders. Cannot be turned off.', true],
  ['kyc', 'Identity checks (KYC)', 'Use of your identity and business details to verify your account.', false],
  ['marketing', 'Product updates', 'Occasional emails about new features.', false],
  ['analytics', 'Usage analytics', 'Anonymous usage statistics to improve the product.', false],
  ['sharing', 'Share business profile with buyers', 'Show your business name and verification badge in the marketplace.', false]
]
export function Privacy() {
  const { me, db, act } = useStore(); const [tab, setTab] = useState('Consent'); const [req, setReq] = useState<string | null>(null); const [detail, setDetail] = useState('')
  const cons = db.consents[me!.id] || {}
  return (
    <>
      <PageHead title="Privacy & consent" sub="Control how your data is used and ask us to access, correct or delete it." />
      <Tabs tabs={['Consent', 'My data requests', 'Privacy policy', 'Terms & conditions']} value={tab} onChange={setTab} />
      {tab === 'Consent' && <Card className="divide-y divide-line !p-0">{CONSENTS.map(([k, t, s, locked]) => { const on = locked || (cons[k] ?? (k !== 'marketing')); return (
        <div key={k} className="flex items-center justify-between gap-4 px-5 py-4"><div><div className="text-sm font-medium text-navy">{t}</div><div className="text-xs text-muted">{s}</div></div>
          <button role="switch" aria-checked={on} aria-label={t} disabled={locked} onClick={() => act(d => { setConsent(d, me!.id, k, !on); return { ok: true, msg: `${t} ${!on ? 'allowed' : 'withdrawn'}.` } })} className={`w-11 h-6 rounded-full relative shrink-0 ${on ? 'bg-teal' : 'bg-slate-300'} ${locked ? 'opacity-50' : ''}`}><span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} /></button></div>) })}</Card>}
      {tab === 'My data requests' && <>
        <div className="flex flex-wrap gap-2 mb-4">{['Access', 'Correction', 'Deletion'].map(t => <button key={t} className="btn-ghost" onClick={() => { setReq(t); setDetail('') }}>Request data {t.toLowerCase()}</button>)}</div>
        <DataTable searchable={false} rows={db.dataReqs.filter(r => r.userId === me!.id)} empty="You have not made any data requests." cols={[{ key: 'created', label: 'Date', render: r => dt(r.created) }, { key: 'type', label: 'Type' }, { key: 'detail', label: 'Detail' }, { key: 'status', label: 'Status', render: r => <Badge v={r.status} /> }, { key: 'response', label: 'Response' }]} /></>}
      {tab === 'Privacy policy' && <Card className="prose-sm max-w-3xl text-sm leading-relaxed space-y-3"><p><b>Demo notice.</b> VeriPay EMI is a university prototype. Nothing you enter should be real personal or financial data.</p><p><b>What we hold.</b> Account details, dummy KYC fields, simulated transactions, messages and security logs, stored in your browser for this demo.</p><p><b>Why.</b> To show how a payment institution would verify customers, monitor transactions and protect data.</p><p><b>Your rights.</b> Request access, correction or deletion from the Privacy page. Requests are answered by a compliance officer.</p><p><b>Retention.</b> Demo retention is set by an administrator under Platform settings.</p><p className="text-muted">Draft text for the project. Align it with the legal dossier before presenting.</p></Card>}
      {tab === 'Terms & conditions' && <Card className="max-w-3xl text-sm leading-relaxed space-y-3"><p><b>1. Prototype.</b> This service is a demonstration. It is not licensed, and it is not approved by SBP or SECP.</p><p><b>2. Simulated money.</b> Balances, payments, settlements and withdrawals are simulated and have no monetary value.</p><p><b>3. Acceptable use.</b> Do not enter real CNICs, bank details or card numbers.</p><p><b>4. Moderation.</b> Messages and listings may be reviewed and removed by administrators.</p><p><b>5. Changes.</b> Demo data may be reset at any time.</p><p className="text-muted">Draft text for the project.</p></Card>}
      {req && <Modal title={`Request data ${req.toLowerCase()}`} onClose={() => setReq(null)}><form onSubmit={e => { e.preventDefault(); const r = act(d => dataRequest(d, me!.id, req, detail)); if (r.ok) setReq(null) }}><Field label="What do you need?"><textarea className="input" rows={3} value={detail} onChange={e => setDetail(e.target.value)} /></Field><button className="btn-primary w-full">Submit request</button></form></Modal>}
    </>
  )
}

export function Security() {
  const { me, db, act, logout } = useStore(); const [tab, setTab] = useState('Sessions'); const [pw, setPw] = useState({ cur: '', next: '' }); const [inc, setInc] = useState(false); const [f, setF] = useState<any>({ title: '', detail: '', severity: 'medium', category: 'PECA' })
  const sid = sessionStorage.getItem('veripay_sid')
  return (
    <>
      <PageHead title="Security center" sub="Your sessions, sign-in history and security settings." actions={<button className="btn-ghost" onClick={() => setInc(true)}>Report security incident</button>} />
      <Tabs tabs={['Sessions', 'Login history', 'Password & 2FA', 'Alerts']} value={tab} onChange={setTab} />
      {tab === 'Sessions' && <DataTable searchable={false} rows={db.sessions.filter(s => s.userId === me!.id)} empty="No active sessions." cols={[{ key: 'device', label: 'Device', render: s => <>{s.device}{s.id === sid && <span className="ml-2"><Badge v="this device" tone="blue" /></span>}</> }, { key: 'ip', label: 'IP (demo)' }, { key: 'at', label: 'Signed in', render: s => dtt(s.at) }, { key: 'act', label: '', render: s => s.id !== sid && <button className="btn-ghost btn-sm" onClick={() => act(d => { d.sessions = d.sessions.filter(x => x.id !== s.id); return { ok: true, msg: 'Session revoked.' } })}>Revoke</button> }]} />}
      {tab === 'Login history' && <DataTable searchable={false} rows={db.logins.filter(l => l.userId === me!.id)} empty="No sign-ins recorded yet." cols={[{ key: 'at', label: 'When', render: l => dtt(l.at) }, { key: 'device', label: 'Device' }, { key: 'ip', label: 'IP (demo)' }, { key: 'ok', label: 'Result', render: l => <Badge v={l.ok ? 'completed' : 'failed'} /> }]} />}
      {tab === 'Password & 2FA' && <div className="grid md:grid-cols-2 gap-5">
        <Card><h2 className="mb-3">Change password</h2><form onSubmit={e => { e.preventDefault(); const r = act(d => changePassword(d, me!.id, pw.cur, pw.next)); if (r.ok) setPw({ cur: '', next: '' }) }}><Field label="Current password"><input type="password" className="input" value={pw.cur} onChange={e => setPw({ ...pw, cur: e.target.value })} /></Field><Field label="New password" hint="8+ characters with letters and numbers"><input type="password" className="input" value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} /></Field><button className="btn-primary">Update password</button></form></Card>
        <Card><h2 className="mb-1">Two-factor authentication</h2><p className="text-sm text-muted mb-4">When on, sign-in asks for a code. In this demo the code is always 123456.</p><div className="flex items-center gap-3"><Badge v={me!.twoFA ? 'active' : 'draft'} tone={me!.twoFA ? 'green' : 'grey'} /><button className="btn-ghost" onClick={() => act(d => { const u = d.users.find(x => x.id === me!.id)!; u.twoFA = !u.twoFA; return { ok: true, msg: `Two-factor authentication ${u.twoFA ? 'enabled' : 'disabled'}.` } })}>{me!.twoFA ? 'Turn off' : 'Turn on'}</button></div></Card></div>}
      {tab === 'Alerts' && <Card className="divide-y divide-line !p-0">{db.secAlerts.filter(a => a.userId === 'all' || a.userId === me!.id).map(a => <div key={a.id} className="px-5 py-3 text-sm flex justify-between gap-3"><span>{a.text}</span><span className="text-xs text-muted whitespace-nowrap">{dt(a.at)}</span></div>)}</Card>}
      {inc && <Modal title="Report a security incident" onClose={() => setInc(false)}><form onSubmit={e => { e.preventDefault(); const r = act(d => reportIncident(d, me!.id, f)); if (r.ok) setInc(false) }}>
        <Field label="Title"><input className="input" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Severity"><select className="input" value={f.severity} onChange={e => setF({ ...f, severity: e.target.value })}><option>low</option><option>medium</option><option>high</option></select></Field><Field label="Area"><select className="input" value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{['PECA', 'PDP', 'AML', 'PS&EFT', 'Operational'].map(c => <option key={c}>{c}</option>)}</select></Field></div>
        <Field label="What happened?"><textarea className="input" rows={3} value={f.detail} onChange={e => setF({ ...f, detail: e.target.value })} /></Field><button className="btn-primary w-full">Submit report</button></form></Modal>}
    </>
  )
}

export function Profile() {
  const { me, act } = useStore(); const [f, setF] = useState({ name: me!.name, phone: me!.phone || '', city: me!.city || '', business: me!.business || '' })
  return (
    <>
      <PageHead title="Profile" sub={`${ROLE_LABEL[me!.role]} · ${me!.email}`} />
      <Card className="max-w-xl"><form onSubmit={e => { e.preventDefault(); if (!f.name.trim()) return; act(d => { const u = d.users.find(x => x.id === me!.id)!; Object.assign(u, { name: f.name.trim(), phone: f.phone, city: f.city }); if (u.role === 'merchant') u.business = f.business.trim() || u.business; return { ok: true, msg: 'Profile saved.' } }) }}>
        <Field label="Full name"><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        {me!.role === 'merchant' && <Field label="Business name"><input className="input" value={f.business} onChange={e => setF({ ...f, business: e.target.value })} /></Field>}
        <div className="grid grid-cols-2 gap-3"><Field label="City"><input className="input" value={f.city} onChange={e => setF({ ...f, city: e.target.value })} /></Field><Field label="Phone (dummy)"><input className="input" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field></div>
        <button className="btn-primary">Save profile</button></form></Card>
    </>
  )
}
