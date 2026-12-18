import { useState } from 'react'
import { useStore } from '../lib/store'
import { Badge, DataTable, Field, Modal, PageHead, Tabs } from '../components/ui'
import { resolveRefund, updateDispute, uname } from '../lib/ops'
import { dt, fmt } from '../lib/utils'

export default function Disputes() {
  const { me, db, act } = useStore(); const [tab, setTab] = useState('Disputes'); const [sel, setSel] = useState<any>(null)
  const staff = ['super_admin', 'support'].includes(me!.role)
  const disputes = staff ? db.disputes : db.disputes.filter(d => d.raisedBy === me!.id || d.against === me!.id)
  const refunds = staff ? db.refunds : db.refunds.filter(r => r.by === me!.id || r.against === me!.id)
  const [status, setStatus] = useState('under_review'); const [res, setRes] = useState('')
  const txRef = (id: string) => db.txs.find(t => t.id === id)?.ref || id
  return (
    <>
      <PageHead title="Refunds & disputes" sub="Refund requests go to the seller. Disputes are reviewed by support." />
      <Tabs tabs={['Disputes', 'Refund requests']} value={tab} onChange={setTab} />
      {tab === 'Disputes'
        ? <DataTable rows={disputes} empty="No disputes. Raise one from a transaction receipt." onRow={staff ? d => { setSel(d); setStatus(d.status === 'open' ? 'under_review' : d.status); setRes(d.resolution) } : undefined} filters={[{ label: 'Status', options: ['open', 'under_review', 'resolved'], get: d => d.status }]} cols={[
          { key: 'created', label: 'Opened', render: d => dt(d.created), sort: d => d.created }, { key: 'tx', label: 'Transaction', render: d => txRef(d.txId), text: d => txRef(d.txId) }, { key: 'by', label: 'Raised by', render: d => uname(db, d.raisedBy), text: d => uname(db, d.raisedBy) }, { key: 'against', label: 'Against', render: d => uname(db, d.against), text: d => uname(db, d.against) }, { key: 'reason', label: 'Reason' }, { key: 'status', label: 'Status', render: d => <Badge v={d.status} /> }]} />
        : <DataTable rows={refunds} empty="No refund requests." cols={[
          { key: 'created', label: 'Requested', render: r => dt(r.created), sort: r => r.created }, { key: 'tx', label: 'Transaction', render: r => txRef(r.txId), text: r => txRef(r.txId) }, { key: 'by', label: 'Buyer', render: r => uname(db, r.by), text: r => uname(db, r.by) }, { key: 'reason', label: 'Reason' }, { key: 'amount', label: 'Amount', right: true, render: r => fmt(r.amount) }, { key: 'status', label: 'Status', render: r => <Badge v={r.status} /> },
          { key: 'act', label: '', render: r => r.status === 'pending' && (r.against === me!.id || me!.role === 'super_admin') ? <div className="flex gap-1.5 justify-end"><button className="btn-primary btn-sm" onClick={() => act(d => resolveRefund(d, r.id, true, me!.name))}>Approve</button><button className="btn-ghost btn-sm" onClick={() => act(d => resolveRefund(d, r.id, false, me!.name))}>Reject</button></div> : null }]} />}
      {sel && <Modal title="Review dispute" onClose={() => setSel(null)}>
        <p className="text-sm mb-3"><b>{uname(db, sel.raisedBy)}</b> vs <b>{uname(db, sel.against)}</b> on {txRef(sel.txId)}</p><p className="text-sm text-muted mb-4">“{sel.reason}”</p>
        <form onSubmit={e => { e.preventDefault(); const r = act(d => updateDispute(d, sel.id, status, res, me!.name)); if (r.ok) setSel(null) }}>
          <Field label="Status"><select className="input" value={status} onChange={e => setStatus(e.target.value)}><option value="under_review">Under review</option><option value="resolved">Resolved</option></select></Field>
          <Field label="Resolution note"><textarea className="input min-h-[80px]" value={res} onChange={e => setRes(e.target.value)} /></Field>
          <button className="btn-primary w-full">Save</button></form></Modal>}
    </>
  )
}
