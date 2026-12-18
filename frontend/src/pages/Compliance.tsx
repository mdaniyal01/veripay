import { useState } from 'react'
import { useStore } from '../lib/store'
import { Badge, DataTable, Field, Modal, PageHead, Tabs, Card, Stat } from '../components/ui'
import { alertAction, processDataReq, reviewKyc, saveStr, uname } from '../lib/ops'
import { dt, dtt, fmt } from '../lib/utils'

export function KycReview() {
  const { me, db, act } = useStore(); const [sel, setSel] = useState<any>(null); const [reason, setReason] = useState('')
  return (
    <>
      <PageHead title="KYC review" sub="Review applications and approve or reject with a reason. Documents are dummy samples." />
      <div className="grid grid-cols-3 gap-3 mb-5"><Stat label="Under review" value={db.kyc.filter(k => k.status === 'under_review').length} tone="warn" /><Stat label="Verified" value={db.kyc.filter(k => k.status === 'verified').length} /><Stat label="Rejected" value={db.kyc.filter(k => k.status === 'rejected').length} /></div>
      <DataTable rows={db.kyc} onRow={k => { setSel(k); setReason('') }} filters={[{ label: 'Status', options: ['under_review', 'verified', 'rejected'], get: k => k.status }]} cols={[
        { key: 'created', label: 'Submitted', render: k => dt(k.created), sort: k => k.created }, { key: 'who', label: 'Applicant', render: k => k.business || k.fullName, text: k => k.business + k.fullName }, { key: 'cnic', label: 'CNIC (dummy)' }, { key: 'docs', label: 'Docs', render: k => k.docs.length }, { key: 'status', label: 'Status', render: k => <Badge v={k.status} /> }]} />
      {sel && <Modal title={`Review: ${sel.business || sel.fullName}`} onClose={() => setSel(null)} wide>
        <dl className="text-sm divide-y divide-line mb-4">{[['Name', sel.fullName], ['CNIC', sel.cnic], ['Business', sel.business || '–'], ['Registration', sel.regNo || '–'], ['Address', sel.address], ['Documents', sel.docs.join(', ')], ['Status', <Badge v={sel.status} />]].map(([k, v]: any) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
        {sel.status === 'rejected' && <p className="text-sm text-bad mb-3">Rejected: {sel.reason}</p>}
        {sel.status === 'under_review' && <><Field label="Rejection reason (required to reject)"><input className="input" value={reason} onChange={e => setReason(e.target.value)} /></Field>
          <div className="flex gap-2"><button className="btn-primary" onClick={() => { const r = act(d => reviewKyc(d, sel.id, true, '', me!.name)); if (r.ok) setSel(null) }}>Approve</button><button className="btn-danger" onClick={() => { const r = act(d => reviewKyc(d, sel.id, false, reason, me!.name)); if (r.ok) setSel(null) }}>Reject</button></div></>}
      </Modal>}
    </>
  )
}

export function Aml() {
  const { me, db, act } = useStore(); const [tab, setTab] = useState('Alerts'); const [selId, setSelId] = useState<string | null>(null)
  const sel = db.alerts.find(a => a.id === selId)
  const canAct = ['compliance', 'super_admin'].includes(me!.role)
  const open = db.alerts.filter(a => a.status === 'open' || a.status === 'reviewing')
  return (
    <>
      <PageHead title="AML & fraud cases" sub="Simulated internal monitoring. STR drafts stay inside this prototype and are never filed with any authority." />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5"><Stat label="Open cases" value={open.length} tone={open.length ? 'warn' : 'ok'} /><Stat label="High severity open" value={open.filter(a => a.severity === 'high').length} tone="bad" /><Stat label="Escalated" value={db.alerts.filter(a => a.status === 'escalated').length} /><Stat label="STR drafts" value={db.alerts.filter(a => a.str).length} /></div>
      <Tabs tabs={['Alerts', 'STR drafts', 'Case history']} value={tab} onChange={setTab} />
      {tab === 'Alerts' && <DataTable rows={db.alerts} onRow={a => setSelId(a.id)} filters={[{ label: 'Status', options: ['open', 'reviewing', 'escalated', 'closed'], get: a => a.status }, { label: 'Severity', options: ['high', 'medium', 'low'], get: a => a.severity }]} cols={[
        { key: 'created', label: 'Raised', render: a => dtt(a.created), sort: a => a.created }, { key: 'type', label: 'Alert' }, { key: 'subject', label: 'Subject', render: a => uname(db, a.subject), text: a => uname(db, a.subject) }, { key: 'score', label: 'Risk score', right: true }, { key: 'severity', label: 'Severity', render: a => <Badge v={a.severity} /> }, { key: 'status', label: 'Status', render: a => <Badge v={a.status} /> }]} />}
      {tab === 'STR drafts' && <DataTable rows={db.alerts.filter(a => a.str)} onRow={a => setSelId(a.id)} empty="No STR drafts yet. Open an alert and choose Prepare STR." cols={[{ key: 'type', label: 'Alert' }, { key: 'subject', label: 'Subject', render: a => uname(db, a.subject) }, { key: 'stage', label: 'Stage', render: a => <Badge v={a.str.stage} tone="blue" />, sort: a => a.str.stage }, { key: 'updated', label: 'Updated', render: a => dtt(a.str.updated) }]} />}
      {tab === 'Case history' && <DataTable rows={db.alerts.flatMap(a => a.history.map((h: any, i: number) => ({ id: a.id + i, ...h, alert: a.type, subject: uname(db, a.subject) })))} cols={[{ key: 'at', label: 'When', render: h => dtt(h.at), sort: h => h.at }, { key: 'alert', label: 'Alert' }, { key: 'subject', label: 'Subject' }, { key: 'by', label: 'By' }, { key: 'action', label: 'Action' }]} />}
      {sel && <CaseModal a={sel} canAct={canAct} onClose={() => setSelId(null)} />}
    </>
  )
}
function CaseModal({ a, canAct, onClose }: any) {
  const { me, db, act } = useStore(); const [note, setNote] = useState(''); const [str, setStr] = useState(a.str?.narrative || ''); const [stage, setStage] = useState(a.str?.stage || 'draft')
  const tx = db.txs.find(t => t.id === a.txId)
  const go = (s: any) => { const r = act(d => alertAction(d, a.id, s, note, me!.name)); if (r.ok) setNote('') }
  return (
    <Modal title={a.type} onClose={onClose} wide>
      <div className="flex flex-wrap gap-2 mb-3"><Badge v={a.severity} /><Badge v={a.status} /><span className="text-sm text-muted">Risk score {a.score}/100 · {uname(db, a.subject)}</span></div>
      {tx && <div className="text-sm bg-canvas rounded-md p-3 mb-4">Transaction {tx.ref} · {fmt(tx.amount)} · {tx.from ? uname(db, tx.from) : 'External'} → {tx.to ? uname(db, tx.to) : 'External'}</div>}
      <div className="label">Timeline</div>
      <ul className="text-sm mb-4 space-y-1">{a.history.map((h: any, i: number) => <li key={i}><span className="text-muted">{dtt(h.at)} · {h.by}:</span> {h.action}</li>)}{a.notes.map((n: any, i: number) => <li key={'n' + i} className="bg-teal-50 rounded px-2 py-1"><span className="text-muted">{dtt(n.at)} · {n.by}:</span> {n.text}</li>)}</ul>
      {canAct && <>
        <Field label="Case note (required to escalate or close)"><textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} /></Field>
        <div className="flex flex-wrap gap-2 mb-5"><button className="btn-ghost btn-sm" onClick={() => go('reviewing')}>Start review</button><button className="btn-ghost btn-sm" onClick={() => go('escalated')}>Escalate</button><button className="btn-ghost btn-sm" onClick={() => go('closed')}>Close as reviewed</button><button className="btn-ghost btn-sm" onClick={() => go('open')}>Reopen</button></div>
        <div className="border-t border-line pt-4"><div className="label">Internal STR preparation (simulated)</div>
          <textarea className="input mb-2" rows={4} placeholder="Describe the activity, parties, amounts, and why it appears suspicious." value={str} onChange={e => setStr(e.target.value)} />
          <div className="flex gap-2"><select className="input w-auto" value={stage} onChange={e => setStage(e.target.value)}><option value="draft">Draft</option><option value="internal_review">Internal review</option><option value="approved_internal">Approved internally</option></select><button className="btn-primary" onClick={() => act(d => saveStr(d, a.id, str, stage, me!.name))}>Save STR draft</button></div></div></>}
    </Modal>
  )
}

export function DataRequests() {
  const { me, db, act } = useStore(); const [sel, setSel] = useState<any>(null); const [resp, setResp] = useState(''); const [st, setSt] = useState('completed')
  return (
    <>
      <PageHead title="Data requests" sub="Access, correction and deletion requests from users." />
      <DataTable rows={db.dataReqs} onRow={r => { setSel(r); setResp(r.response); setSt(r.status === 'pending' ? 'completed' : r.status) }} filters={[{ label: 'Status', options: ['pending', 'completed', 'rejected'], get: r => r.status }]} cols={[
        { key: 'created', label: 'Received', render: r => dt(r.created), sort: r => r.created }, { key: 'user', label: 'User', render: r => uname(db, r.userId), text: r => uname(db, r.userId) }, { key: 'type', label: 'Type' }, { key: 'detail', label: 'Detail' }, { key: 'status', label: 'Status', render: r => <Badge v={r.status} /> }]} />
      {sel && <Modal title={`${sel.type} request`} onClose={() => setSel(null)}>
        <p className="text-sm mb-3">{sel.detail}</p>
        <form onSubmit={e => { e.preventDefault(); const r = act(d => processDataReq(d, sel.id, st, resp, me!.name)); if (r.ok) setSel(null) }}>
          <Field label="Outcome"><select className="input" value={st} onChange={e => setSt(e.target.value)}><option value="completed">Completed</option><option value="rejected">Rejected</option></select></Field>
          <Field label="Response to the user"><textarea className="input" rows={3} value={resp} onChange={e => setResp(e.target.value)} /></Field>
          <button className="btn-primary w-full">Save response</button></form></Modal>}
    </>
  )
}
