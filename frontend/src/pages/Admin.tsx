import { useState } from 'react'
import { Download } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, Card, Confirm, DataTable, Field, Modal, PageHead, Stat, Tabs } from '../components/ui'
import { audit, deleteProduct, notify, uname } from '../lib/ops'
import { dt, dtt, downloadCSV, fmt, ROLE_LABEL, uid } from '../lib/utils'

export function Users() {
  const { me, db, act } = useStore(); const [ask, setAsk] = useState<any>(null); const [role, setRole] = useState<any>(null); const [nr, setNr] = useState('')
  const admin = me!.role === 'super_admin'
  return (
    <>
      <PageHead title="Users" sub="View accounts, suspend or reactivate them, and change roles." actions={<button className="btn-ghost" onClick={() => downloadCSV('users.csv', db.users.map(u => ({ name: u.name, business: u.business || '', email: u.email, role: u.role, kyc: u.kyc, status: u.status })))}><Download size={15} />Export</button>} />
      <DataTable rows={db.users} filters={[{ label: 'Role', options: Object.keys(ROLE_LABEL), get: u => u.role }, { label: 'Status', options: ['active', 'suspended'], get: u => u.status }]} cols={[
        { key: 'name', label: 'Name', render: u => <div><div className="font-medium">{u.business || u.name}</div><div className="text-xs text-muted">{u.email}</div></div>, text: u => u.name + u.email + (u.business || '') },
        { key: 'role', label: 'Role', render: u => ROLE_LABEL[u.role] }, { key: 'kyc', label: 'KYC', render: u => <Badge v={u.kyc} /> }, { key: 'balance', label: 'Demo balance', right: true, render: u => fmt(u.balance) }, { key: 'status', label: 'Status', render: u => <Badge v={u.status} /> },
        ...(admin ? [{ key: 'act', label: '', render: (u: any) => u.id === me!.id ? null : <div className="flex gap-1.5 justify-end"><button className="btn-ghost btn-sm" onClick={() => { setRole(u); setNr(u.role) }}>Role</button><button className={`btn-sm ${u.status === 'active' ? 'btn-ghost text-bad' : 'btn-primary'}`} onClick={() => setAsk(u)}>{u.status === 'active' ? 'Suspend' : 'Reactivate'}</button></div> }] : [])]} />
      {ask && <Confirm title={ask.status === 'active' ? 'Suspend account' : 'Reactivate account'} danger={ask.status === 'active'} text={ask.status === 'active' ? `${ask.business || ask.name} will be signed out of payments and cannot send or receive money.` : `Restore access for ${ask.business || ask.name}?`} onYes={() => act(d => { const u = d.users.find(x => x.id === ask.id)!; u.status = u.status === 'active' ? 'suspended' : 'active'; audit(d, me!.name, `User ${u.status}`, u.email); return { ok: true, msg: `Account ${u.status}.` } })} onClose={() => setAsk(null)} />}
      {role && <Modal title={`Change role: ${role.name}`} onClose={() => setRole(null)}><Field label="Role"><select className="input" value={nr} onChange={e => setNr(e.target.value)}>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field><button className="btn-primary w-full" onClick={() => { act(d => { const u = d.users.find(x => x.id === role.id)!; u.role = nr as any; audit(d, me!.name, 'Role changed', `${u.email} → ${nr}`); return { ok: true, msg: 'Role updated.' } }); setRole(null) }}>Save role</button></Modal>}
    </>
  )
}

export function Wallets() {
  const { db } = useStore()
  return (
    <>
      <PageHead title="Wallet monitor" sub="Simulated balances across the platform." />
      <div className="grid grid-cols-2 gap-3 mb-5"><Stat label="Total demo float" value={fmt(db.users.reduce((a, u) => a + u.balance, 0))} /><Stat label="Wallets" value={db.users.filter(u => ['merchant', 'buyer'].includes(u.role)).length} /></div>
      <DataTable rows={db.users.filter(u => ['merchant', 'buyer'].includes(u.role))} cols={[{ key: 'name', label: 'Holder', render: u => u.business || u.name, text: u => u.name + (u.business || '') }, { key: 'kyc', label: 'KYC', render: u => <Badge v={u.kyc} /> }, { key: 'balance', label: 'Balance', right: true, render: u => fmt(u.balance) }, { key: 'tx', label: 'Transactions', right: true, render: u => db.txs.filter(t => t.from === u.id || t.to === u.id).length, sort: u => db.txs.filter(t => t.from === u.id || t.to === u.id).length }, { key: 'status', label: 'Status', render: u => <Badge v={u.status} /> }]} />
    </>
  )
}

export function Moderation() {
  const { me, db, act } = useStore(); const [tab, setTab] = useState('Reported chats'); const [view, setView] = useState<any>(null); const [ask, setAsk] = useState<any>(null)
  const reported = db.convos.filter(c => c.reports.length)
  return (
    <>
      <PageHead title="Moderation" sub="Review reported conversations and marketplace listings." />
      <Tabs tabs={['Reported chats', 'Listings']} value={tab} onChange={setTab} />
      {tab === 'Reported chats' ? <DataTable rows={reported} empty="No reported conversations." onRow={setView} cols={[{ key: 'm', label: 'Between', render: c => c.members.map((m: string) => uname(db, m)).join(' & '), text: c => c.members.map((m: string) => uname(db, m)).join(' ') }, { key: 'r', label: 'Latest report', render: c => c.reports.at(-1).reason }, { key: 's', label: 'Status', render: c => <Badge v={c.reports.every((r: any) => r.status === 'resolved') ? 'resolved' : 'open'} /> }]} />
        : <DataTable rows={db.products} cols={[{ key: 'name', label: 'Product' }, { key: 'seller', label: 'Seller', render: p => uname(db, p.seller), text: p => uname(db, p.seller) }, { key: 'price', label: 'Price', right: true, render: p => fmt(p.price) }, { key: 'status', label: 'Status', render: p => <Badge v={p.status} /> },
          { key: 'a', label: '', render: p => me!.role === 'super_admin' ? <div className="flex gap-1.5 justify-end"><button className="btn-ghost btn-sm" onClick={() => act(d => { const x = d.products.find(k => k.id === p.id)!; x.status = x.status === 'active' ? 'hidden' : 'active'; audit(d, me!.name, `Listing ${x.status}`, x.name); return { ok: true, msg: `Listing ${x.status}.` } })}>{p.status === 'active' ? 'Hide' : 'Restore'}</button><button className="btn-ghost btn-sm text-bad" onClick={() => setAsk(p)}>Delete</button></div> : null }]} />}
      {view && <Modal title="Reported conversation" onClose={() => setView(null)} wide>
        <div className="space-y-2 mb-4 max-h-64 overflow-auto">{view.messages.map((m: any) => <div key={m.id} className="text-sm bg-canvas rounded px-3 py-2"><b>{uname(db, m.from)}:</b> {m.text}</div>)}</div>
        {view.reports.map((r: any, i: number) => <p key={i} className="text-xs text-muted">Reported by {uname(db, r.by)} on {dtt(r.at)}: {r.reason}</p>)}
        <div className="flex flex-wrap gap-2 mt-4"><button className="btn-primary" onClick={() => { act(d => { const c = d.convos.find(k => k.id === view.id)!; c.reports.forEach((r: any) => r.status = 'resolved'); audit(d, me!.name, 'Chat report resolved', ''); return { ok: true, msg: 'Report marked resolved.' } }); setView(null) }}>Mark resolved</button>
          <button className="btn-ghost text-bad" onClick={() => { act(d => { const c = d.convos.find(k => k.id === view.id)!; c.blockedBy = ['admin']; c.reports.forEach((r: any) => r.status = 'resolved'); audit(d, me!.name, 'Conversation blocked by moderator', ''); return { ok: true, msg: 'Conversation blocked.' } }); setView(null) }}>Block conversation</button></div></Modal>}
      {ask && <Confirm title="Delete listing" danger text={`Permanently delete “${ask.name}”?`} confirm="Delete" onYes={() => act(d => deleteProduct(d, ask.id, me!.name))} onClose={() => setAsk(null)} />}
    </>
  )
}

export function Support() {
  const { me, db, act } = useStore(); const staff = ['support', 'super_admin'].includes(me!.role); const [sel, setSel] = useState<any>(null); const [reply, setReply] = useState(''); const [open, setOpen] = useState(false); const [f, setF] = useState({ subject: '', body: '' })
  const rows = staff ? db.tickets : db.tickets.filter(t => t.userId === me!.id); const cur = sel && db.tickets.find(t => t.id === sel)
  return (
    <>
      <PageHead title="Support tickets" sub={staff ? 'Complaints and questions from users.' : 'Ask for help or raise a complaint.'} actions={!staff && <button className="btn-primary" onClick={() => setOpen(true)}>New ticket</button>} />
      <DataTable rows={rows} onRow={t => setSel(t.id)} empty="No tickets." filters={[{ label: 'Status', options: ['open', 'resolved'], get: t => t.status }]} cols={[{ key: 'created', label: 'Opened', render: t => dt(t.created), sort: t => t.created }, { key: 'subject', label: 'Subject' }, ...(staff ? [{ key: 'u', label: 'User', render: (t: any) => uname(db, t.userId), text: (t: any) => uname(db, t.userId) }] : []), { key: 'replies', label: 'Replies', render: t => t.replies.length }, { key: 'status', label: 'Status', render: t => <Badge v={t.status} /> }]} />
      {cur && <Modal title={cur.subject} onClose={() => setSel(null)} wide>
        <p className="text-sm bg-canvas rounded p-3 mb-3">{cur.body}</p>
        {cur.replies.map((r: any, i: number) => <p key={i} className="text-sm border-l-2 border-teal pl-3 mb-2"><b>{r.by}</b> <span className="text-xs text-muted">{dtt(r.at)}</span><br />{r.text}</p>)}
        <form className="mt-3" onSubmit={e => { e.preventDefault(); if (!reply.trim()) return; act(d => { const t = d.tickets.find(x => x.id === cur.id)!; t.replies.push({ by: me!.name, text: reply, at: Date.now() }); if (staff) notify(d, t.userId, `Support replied to "${t.subject}"`); return { ok: true, msg: 'Reply sent.' } }); setReply('') }}>
          <textarea className="input mb-2" rows={2} placeholder="Write a reply" value={reply} onChange={e => setReply(e.target.value)} /><div className="flex gap-2"><button className="btn-primary">Send reply</button>
            <button type="button" className="btn-ghost" onClick={() => act(d => { const t = d.tickets.find(x => x.id === cur.id)!; t.status = t.status === 'open' ? 'resolved' : 'open'; return { ok: true, msg: `Ticket ${t.status}.` } })}>{cur.status === 'open' ? 'Mark resolved' : 'Reopen'}</button></div></form></Modal>}
      {open && <Modal title="New support ticket" onClose={() => setOpen(false)}><form onSubmit={e => { e.preventDefault(); if (!f.subject.trim() || !f.body.trim()) return; act(d => { d.tickets.unshift({ id: uid('tk'), userId: me!.id, subject: f.subject, body: f.body, status: 'open', priority: 'normal', created: Date.now(), replies: [] }); return { ok: true, msg: 'Ticket created.' } }); setOpen(false) }}><Field label="Subject"><input className="input" value={f.subject} onChange={e => setF({ ...f, subject: e.target.value })} /></Field><Field label="Details"><textarea className="input" rows={4} value={f.body} onChange={e => setF({ ...f, body: e.target.value })} /></Field><button className="btn-primary w-full">Submit ticket</button></form></Modal>}
    </>
  )
}

export function Audit() {
  const { db } = useStore()
  return <><PageHead title="Audit logs" sub="Every admin, compliance and system action is recorded here." actions={<button className="btn-ghost" onClick={() => downloadCSV('audit-log.csv', db.audit.map(a => ({ time: new Date(a.at).toISOString(), actor: a.actor, action: a.action, detail: a.detail })))}><Download size={15} />Export</button>} />
    <DataTable pageSize={12} rows={db.audit} cols={[{ key: 'at', label: 'Time', render: a => dtt(a.at), sort: a => a.at }, { key: 'actor', label: 'Actor' }, { key: 'action', label: 'Action' }, { key: 'detail', label: 'Detail' }]} /></>
}

export function Settings() {
  const { me, db, act, resetDemo } = useStore(); const [s, setS] = useState<any>({ ...db.settings }); const [ask, setAsk] = useState(false)
  const F = (k: string, label: string, hint?: string) => <Field label={label} hint={hint}><input className="input" type="number" min="0" value={s[k]} onChange={e => setS({ ...s, [k]: e.target.value })} /></Field>
  return (
    <>
      <PageHead title="Platform settings" sub="Limits and monitoring thresholds. Changes apply immediately and are written to the audit log." />
      <Card className="max-w-2xl"><form onSubmit={e => { e.preventDefault(); const n: any = {}; for (const k of Object.keys(s)) n[k] = typeof db.settings[k] === 'boolean' ? s[k] : Number(s[k]); if (Object.values(n).some(v => typeof v === 'number' && (isNaN(v) || v < 0))) return act(() => ({ ok: false, error: 'Enter valid numbers (zero or more).' })); act(d => { d.settings = n; audit(d, me!.name, 'Platform settings updated', ''); return { ok: true, msg: 'Settings saved.' } }) }}>
        <h2 className="mb-3">Wallet limits (PKR)</h2><div className="grid sm:grid-cols-2 gap-x-4">{F('perTxLimit', 'Per transaction (verified)')}{F('dailyLimit', 'Daily (verified)')}{F('unverifiedPerTx', 'Per transaction (unverified)')}{F('unverifiedDaily', 'Daily (unverified)')}</div>
        <h2 className="mb-3 mt-3">AML thresholds</h2><div className="grid sm:grid-cols-3 gap-x-4">{F('highValue', 'High-value alert (PKR)')}{F('smallTxAmount', 'Small payment below (PKR)')}{F('smallTxCount', 'Small payments in 24h')}</div>
        <h2 className="mb-3 mt-3">Data</h2>{F('retentionMonths', 'Retention period (months)')}
        <div className="flex gap-2 mt-2"><button className="btn-primary">Save settings</button><button type="button" className="btn-ghost text-bad" onClick={() => setAsk(true)}>Reset demo data</button></div></form></Card>
      {ask && <Confirm title="Reset demo data" danger text="All changes made in this browser will be replaced with the original sample data and you will be signed out." confirm="Reset" onYes={resetDemo} onClose={() => setAsk(false)} />}
    </>
  )
}
