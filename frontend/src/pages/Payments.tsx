import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Copy, Plus } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, Card, Confirm, DataTable, Field, Modal, PageHead, Tabs } from '../components/ui'
import { cancelRequest, createRequest, declineRequest, payInvoice, payRequest, uname } from '../lib/ops'
import { dt, fmt } from '../lib/utils'
import { api } from '../lib/api'

export default function Payments() {
  const { me, db, run, toast } = useStore(); const [sp, setSp] = useSearchParams()
  const [tab, setTab] = useState('Received requests'); const [open, setOpen] = useState(false); const [ask, setAsk] = useState<any>(null)
  useEffect(() => { if (sp.get('new')) { setOpen(true); setSp({}, { replace: true }) } }, [])
  const incoming = db.requests.filter(r => r.to === me!.id), outgoing = db.requests.filter(r => r.from === me!.id)
  const link = (r: any) => `${location.origin}/pay/${r.code}`
  const copy = (r: any) => { navigator.clipboard?.writeText(link(r)); toast('Payment link copied.') }
  const rows = tab === 'Received requests' ? incoming : outgoing
  return (
    <>
      <PageHead title="Payment requests" sub="Ask another business for payment, share a link, or pay a request sent to you." actions={<button className="btn-primary" onClick={() => setOpen(true)}><Plus size={15} />New request</button>} />
      <Tabs tabs={['Received requests', 'Sent requests']} value={tab} onChange={setTab} />
      <DataTable rows={rows} filters={[{ label: 'Status', options: ['pending', 'paid', 'declined', 'cancelled'], get: r => r.status }]} empty="No payment requests yet." cols={[
        { key: 'code', label: 'Code' }, { key: 'party', label: tab === 'Received requests' ? 'From' : 'To', render: r => uname(db, tab === 'Received requests' ? r.from : r.to), text: r => uname(db, tab === 'Received requests' ? r.from : r.to) },
        { key: 'note', label: 'Note' }, { key: 'amount', label: 'Amount', right: true, render: r => fmt(r.amount) }, { key: 'created', label: 'Date', render: r => dt(r.created) }, { key: 'status', label: 'Status', render: r => <Badge v={r.status} /> },
        { key: 'act', label: '', render: r => r.status !== 'pending' ? null : tab === 'Received requests'
          ? <div className="flex gap-1.5 justify-end"><button className="btn-primary btn-sm" onClick={() => setAsk({ t: 'Pay request', text: `Pay ${fmt(r.amount)} to ${uname(db, r.from)}?`, f: () => run(d => payRequest(d, r.id, me!.id), () => api.post(`/requests/${r.id}/pay`), 'Request paid.') })}>Pay</button><button className="btn-ghost btn-sm" onClick={() => run(d => declineRequest(d, r.id), () => api.post(`/requests/${r.id}/decline`), 'Request declined.')}>Decline</button></div>
          : <div className="flex gap-1.5 justify-end"><button className="btn-ghost btn-sm" onClick={() => copy(r)}><Copy size={13} />Link</button><button className="btn-ghost btn-sm" onClick={() => setAsk({ t: 'Cancel request', danger: true, text: `Cancel request ${r.code}?`, f: () => run(d => cancelRequest(d, r.id), () => api.post(`/requests/${r.id}/cancel`), 'Request cancelled.') })}>Cancel</button></div> }]} />
      {open && <NewRequest onClose={() => setOpen(false)} />}
      {ask && <Confirm title={ask.t} text={ask.text} danger={ask.danger} confirm="Yes, continue" onYes={ask.f} onClose={() => setAsk(null)} />}
    </>
  )
}
function NewRequest({ onClose }: any) {
  const { me, db, run } = useStore(); const [f, setF] = useState({ to: '', amount: '', note: '' })
  return (
    <Modal title="New payment request" onClose={onClose}>
      <form onSubmit={async e => { e.preventDefault(); const r = await run(d => createRequest(d, me!.id, f), () => api.post('/requests', { to: f.to, amount: Number(f.amount), note: f.note }), 'Payment request created.'); if (r.ok) onClose() }}>
        <Field label="Request from"><select className="input" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} required><option value="">Choose business or buyer</option>{db.users.filter(u => u.id !== me!.id && ['merchant', 'buyer'].includes(u.role) && u.status === 'active').map(u => <option key={u.id} value={u.id}>{u.business || u.name}</option>)}</select></Field>
        <Field label="Amount (PKR)"><input className="input" type="number" min="1" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} required /></Field>
        <Field label="Reason"><input className="input" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></Field>
        <button className="btn-primary w-full">Create request and link</button>
      </form>
    </Modal>
  )
}

/** Payment link landing page: /pay/:code (payment request or invoice number) */
export function PayPage() {
  const { code } = useParams(); const { db, me, run } = useStore(); const nav = useNavigate()
  const r = db.requests.find(x => x.code === code); const i = db.invoices.find(x => x.number === code || x.id === code)
  const item: any = r || i
  if (!item) return <Card className="max-w-md mx-auto text-center"><h2>Link not found</h2><p className="text-sm text-muted mt-2">This payment link does not exist in the demo data.</p><Link className="btn-primary mt-4" to="/dashboard">Go to dashboard</Link></Card>
  const amount = r ? r.amount : i!.total, to = item.to, from = item.from, status = item.status
  const mineToPay = to === me!.id
  return (
    <Card className="max-w-md mx-auto">
      <h1>Payment link</h1><p className="text-sm text-muted mb-4">{r ? `Request ${r.code}` : `Invoice ${i!.number}`}</p>
      <div className="text-3xl font-semibold text-navy">{fmt(amount)}</div>
      <dl className="text-sm mt-4 divide-y divide-line">
        <div className="flex justify-between py-2"><dt className="text-muted">Pay to</dt><dd>{uname(db, from)}</dd></div>
        <div className="flex justify-between py-2"><dt className="text-muted">Addressed to</dt><dd>{uname(db, to)}</dd></div>
        <div className="flex justify-between py-2"><dt className="text-muted">Status</dt><dd><Badge v={status} /></dd></div>
      </dl>
      {status === 'paid' ? <p className="text-sm text-ok mt-4">This has been paid. Thank you.</p> : mineToPay && ['pending', 'sent'].includes(status)
        ? <button className="btn-primary w-full mt-5" onClick={async () => { const res = await run(d => r ? payRequest(d, r.id, me!.id) : payInvoice(d, i!.id, me!.id), () => api.post(r ? `/requests/${r.id}/pay` : `/invoices/${i!.id}/pay`), 'Payment completed.'); if (res.ok) nav('/transactions') }}>Pay {fmt(amount)} from demo wallet</button>
        : <p className="text-sm text-muted mt-4">{['pending', 'sent'].includes(status) ? 'Sign in as the addressed business to pay this link.' : 'This link can no longer be paid.'}</p>}
    </Card>
  )
}
