import { useState } from 'react'
import { useStore } from '../lib/store'
import { Badge, Confirm, DataTable, Modal, PageHead, Tabs } from '../components/ui'
import { advanceOrder, cancelOrder, uname } from '../lib/ops'
import { dt, dtt, fmt } from '../lib/utils'

const FLOW = ['placed', 'confirmed', 'shipped', 'delivered']
export default function Orders() {
  const { me, db, act } = useStore(); const [tab, setTab] = useState(me!.role === 'merchant' ? 'Selling' : 'Buying'); const [sel, setSel] = useState<any>(null); const [ask, setAsk] = useState<any>(null)
  const rows = db.orders.filter(o => (tab === 'Selling' ? o.seller : o.buyer) === me!.id)
  const cur = sel && db.orders.find(o => o.id === sel.id)
  return (
    <>
      <PageHead title="Orders" sub={tab === 'Selling' ? 'Update status as you fulfil orders.' : 'Track what you have bought. Orders can be cancelled until they ship.'} />
      {me!.role === 'merchant' && <Tabs tabs={['Selling', 'Buying']} value={tab} onChange={setTab} />}
      <DataTable rows={rows} onRow={setSel} empty="No orders yet." filters={[{ label: 'Status', options: [...FLOW, 'cancelled'], get: o => o.status }]} cols={[
        { key: 'number', label: 'Order' }, { key: 'created', label: 'Date', render: o => dt(o.created), sort: o => o.created },
        { key: 'party', label: tab === 'Selling' ? 'Buyer' : 'Seller', render: o => uname(db, tab === 'Selling' ? o.buyer : o.seller), text: o => uname(db, tab === 'Selling' ? o.buyer : o.seller) },
        { key: 'total', label: 'Total', right: true, render: o => fmt(o.total) }, { key: 'status', label: 'Status', render: o => <Badge v={o.status} /> }]} />
      {cur && (
        <Modal title={cur.number} onClose={() => setSel(null)} wide>
          <ol className="flex items-center gap-1 mb-5 text-xs overflow-x-auto" aria-label="Order progress">{FLOW.map((s, i) => { const done = cur.status !== 'cancelled' && FLOW.indexOf(cur.status) >= i; return <li key={s} className="flex items-center gap-1 flex-1 min-w-[70px]"><span className={`h-2 flex-1 rounded ${done ? 'bg-teal' : 'bg-line'}`} /><span className={done ? 'text-teal font-medium' : 'text-muted'}>{s}</span></li> })}</ol>
          {cur.status === 'cancelled' && <p className="text-sm text-bad mb-3">This order was cancelled and the payment was returned.</p>}
          <table className="w-full text-sm"><tbody>{cur.items.map((i: any, k: number) => <tr key={k}><td className="td">{i.name}</td><td className="td text-right">{i.qty} × {fmt(i.price)}</td><td className="td text-right">{fmt(i.qty * i.price)}</td></tr>)}</tbody></table>
          <div className="flex justify-between font-semibold text-navy pt-3"><span>Total</span><span>{fmt(cur.total)}</span></div>
          {cur.address && <p className="text-sm text-muted mt-3">Deliver to: {cur.address}</p>}
          <div className="text-xs text-muted mt-3">{cur.history.map((h: any) => `${h.status} · ${dtt(h.at)}`).join('  →  ')}</div>
          <div className="flex gap-2 mt-5">
            {cur.seller === me!.id && FLOW.indexOf(cur.status) >= 0 && cur.status !== 'delivered' && <button className="btn-primary" onClick={() => act(d => advanceOrder(d, cur.id, me!.name))}>Mark as {FLOW[FLOW.indexOf(cur.status) + 1]}</button>}
            {['placed', 'confirmed'].includes(cur.status) && <button className="btn-ghost text-bad" onClick={() => setAsk(cur)}>Cancel order</button>}
          </div>
        </Modal>)}
      {ask && <Confirm title="Cancel order" danger text={`Cancel ${ask.number}? ${fmt(ask.total)} will be returned to the buyer's demo wallet.`} confirm="Cancel order" onYes={() => act(d => cancelOrder(d, ask.id, me!.id))} onClose={() => setAsk(null)} />}
    </>
  )
}
