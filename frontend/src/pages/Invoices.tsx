import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, Plus, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, Confirm, DataTable, Field, Modal, PageHead, Tabs } from '../components/ui'
import { payInvoice, saveInvoice, sendInvoice, uname } from '../lib/ops'
import { dt, download, fmt } from '../lib/utils'
import { api } from '../lib/api'

const invText = (db: any, i: any) => ['VERIPAY EMI – INVOICE (DEMO)', `Invoice: ${i.number}`, `Date: ${dt(i.created)}   Due: ${dt(i.due)}`, `From: ${uname(db, i.from)}`, `To: ${uname(db, i.to)}`, '', ...i.items.map((x: any) => `${x.name}  x${x.qty} @ ${fmt(x.price)} = ${fmt(x.qty * x.price)}`), '', `TOTAL: ${fmt(i.total)}`, `Status: ${i.status}`, '', 'DEMO ENVIRONMENT – NO REAL MONEY OR FINANCIAL TRANSACTIONS'].join('\n')

export default function Invoices() {
  const { me, db, run } = useStore(); const [sp, setSp] = useSearchParams()
  const isM = me!.role === 'merchant'
  const [tab, setTab] = useState(isM ? 'Issued' : 'Received'); const [open, setOpen] = useState(false); const [view, setView] = useState<any>(null); const [ask, setAsk] = useState<any>(null)
  useEffect(() => { if (sp.get('new') && isM) { setOpen(true); setSp({}, { replace: true }) } }, [])
  const now = Date.now()
  const status = (i: any) => i.status === 'sent' && i.due < now ? 'overdue' : i.status
  const rows = (tab === 'Issued' ? db.invoices.filter(i => i.from === me!.id) : db.invoices.filter(i => i.to === me!.id && i.status !== 'draft')).map(i => ({ ...i, shown: status(i) }))
  return (
    <>
      <PageHead title="Invoices" sub="Create, send and pay business invoices. Each paid invoice produces a transaction receipt." actions={isM && <button className="btn-primary" onClick={() => setOpen(true)}><Plus size={15} />New invoice</button>} />
      <Tabs tabs={isM ? ['Issued', 'Received'] : ['Received']} value={tab} onChange={setTab} />
      <DataTable rows={rows} onRow={setView} empty="No invoices in this view." filters={[{ label: 'Status', options: ['draft', 'sent', 'overdue', 'paid'], get: r => r.shown }]} cols={[
        { key: 'number', label: 'Invoice' }, { key: 'party', label: tab === 'Issued' ? 'Billed to' : 'From', render: i => uname(db, tab === 'Issued' ? i.to : i.from), text: i => uname(db, tab === 'Issued' ? i.to : i.from) },
        { key: 'total', label: 'Total', right: true, render: i => fmt(i.total) }, { key: 'due', label: 'Due', render: i => dt(i.due) }, { key: 'shown', label: 'Status', render: i => <Badge v={i.shown} /> }]} />
      {open && <NewInvoice onClose={() => setOpen(false)} />}
      {view && (
        <Modal title={view.number} onClose={() => setView(null)} wide>
          <div className="grid sm:grid-cols-2 gap-3 text-sm mb-4"><div><div className="text-xs text-muted">From</div>{uname(db, view.from)}</div><div><div className="text-xs text-muted">Billed to</div>{uname(db, view.to)}</div><div><div className="text-xs text-muted">Issued</div>{dt(view.created)}</div><div><div className="text-xs text-muted">Due</div>{dt(view.due)}</div></div>
          <table className="w-full text-sm mb-3"><thead><tr><th className="th">Item</th><th className="th text-right">Qty</th><th className="th text-right">Price</th><th className="th text-right">Amount</th></tr></thead><tbody>{view.items.map((x: any, k: number) => <tr key={k}><td className="td">{x.name}</td><td className="td text-right">{x.qty}</td><td className="td text-right">{fmt(x.price)}</td><td className="td text-right">{fmt(x.qty * x.price)}</td></tr>)}</tbody></table>
          <div className="flex justify-between font-semibold text-navy border-t border-line pt-3"><span>Total</span><span>{fmt(view.total)}</span></div>
          <div className="flex flex-wrap gap-2 mt-5">
            <button className="btn-ghost" onClick={() => download(`${view.number}.txt`, invText(db, view))}><Download size={15} />Download</button>
            {view.from === me!.id && view.status === 'draft' && <button className="btn-primary" onClick={() => { run(d => sendInvoice(d, view.id), () => api.post(`/invoices/${view.id}/send`), 'Invoice sent.'); setView(null) }}>Send invoice</button>}
            {view.to === me!.id && ['sent'].includes(view.status) && <button className="btn-primary" onClick={() => setAsk(view)}>Pay {fmt(view.total)}</button>}
          </div>
        </Modal>)}
      {ask && <Confirm title="Pay invoice" text={`Pay ${fmt(ask.total)} to ${uname(db, ask.from)} from your demo wallet?`} confirm="Pay now" onYes={() => { run(d => payInvoice(d, ask.id, me!.id), () => api.post(`/invoices/${ask.id}/pay`), 'Invoice paid.'); setView(null) }} onClose={() => setAsk(null)} />}
    </>
  )
}
function NewInvoice({ onClose }: any) {
  const { me, db, run } = useStore()
  const [f, setF] = useState<any>({ to: '', due: new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10), note: '', items: [{ name: '', qty: 1, price: '' }] })
  const setItem = (k: number, p: any) => setF({ ...f, items: f.items.map((x: any, i: number) => i === k ? { ...x, ...p } : x) })
  const total = f.items.reduce((a: number, x: any) => a + (Number(x.qty) || 0) * (Number(x.price) || 0), 0)
  const submit = async (send: boolean) => {
    const body = { to: f.to, due: f.due, note: f.note, send, items: f.items.map((x: any) => ({ name: x.name, qty: Number(x.qty), price: Number(x.price) })) }
    const r = await run(d => saveInvoice(d, me!.id, f, send), () => api.post('/invoices', body), send ? 'Invoice sent.' : 'Draft saved.'); if (r.ok) onClose()
  }
  return (
    <Modal title="New invoice" onClose={onClose} wide>
      <form onSubmit={e => { e.preventDefault(); submit(true) }}>
        <div className="grid sm:grid-cols-2 gap-x-3"><Field label="Bill to"><select className="input" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} required><option value="">Choose business</option>{db.users.filter(u => u.id !== me!.id && u.role === 'merchant' && u.status === 'active').map(u => <option key={u.id} value={u.id}>{u.business}</option>)}</select></Field>
          <Field label="Due date"><input type="date" className="input" value={f.due} onChange={e => setF({ ...f, due: e.target.value })} required /></Field></div>
        <div className="label">Line items</div>
        {f.items.map((x: any, k: number) => (
          <div key={k} className="grid grid-cols-[1fr_70px_110px_32px] gap-2 mb-2">
            <input aria-label="Item" className="input" placeholder="Description" value={x.name} onChange={e => setItem(k, { name: e.target.value })} />
            <input aria-label="Quantity" className="input" type="number" min="1" value={x.qty} onChange={e => setItem(k, { qty: e.target.value })} />
            <input aria-label="Unit price" className="input" type="number" min="0" placeholder="Price" value={x.price} onChange={e => setItem(k, { price: e.target.value })} />
            <button type="button" aria-label="Remove line" className="grid place-items-center text-muted hover:text-bad" disabled={f.items.length === 1} onClick={() => setF({ ...f, items: f.items.filter((_: any, i: number) => i !== k) })}><Trash2 size={15} /></button>
          </div>))}
        <button type="button" className="btn-ghost btn-sm mb-3" onClick={() => setF({ ...f, items: [...f.items, { name: '', qty: 1, price: '' }] })}><Plus size={13} />Add line</button>
        <Field label="Note"><input className="input" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></Field>
        <div className="flex justify-between items-center border-t border-line pt-3"><div className="text-sm">Total <span className="font-semibold text-navy ml-1">{fmt(total)}</span></div>
          <div className="flex gap-2"><button type="button" className="btn-ghost" onClick={() => submit(false)}>Save draft</button><button className="btn-primary">Send invoice</button></div></div>
      </form>
    </Modal>
  )
}
