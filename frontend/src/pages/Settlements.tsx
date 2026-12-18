import { useState } from 'react'
import { Download, Landmark } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, DataTable, Field, Modal, PageHead, Stat } from '../components/ui'
import { markSettled, requestSettlement, uname } from '../lib/ops'
import { dt, downloadCSV, fmt } from '../lib/utils'
import { api } from '../lib/api'

export default function Settlements() {
  const { me, db, run } = useStore(); const [open, setOpen] = useState(false); const isM = me!.role === 'merchant'
  const rows = isM ? db.settlements.filter(s => s.merchant === me!.id) : db.settlements
  const [amount, setAmount] = useState(''); const [bank, setBank] = useState('HBL ****4821')
  return (
    <>
      <PageHead title="Settlements" sub="Payouts from your wallet to your linked bank account (simulated)." actions={<><button className="btn-ghost" onClick={() => downloadCSV('settlements.csv', rows.map(s => ({ reference: s.ref, merchant: uname(db, s.merchant), amount: s.amount, bank: s.bank, status: s.status, date: new Date(s.created).toISOString() })))}><Download size={15} />Download</button>{isM && <button className="btn-primary" onClick={() => setOpen(true)}><Landmark size={15} />Request settlement</button>}</>} />
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-5"><Stat label="Settled" value={fmt(rows.filter(s => s.status === 'settled').reduce((a, s) => a + s.amount, 0))} /><Stat label="Processing" value={fmt(rows.filter(s => s.status === 'processing').reduce((a, s) => a + s.amount, 0))} />{isM && <Stat label="Wallet balance (demo)" value={fmt(me!.balance)} />}</div>
      <DataTable rows={rows} filters={[{ label: 'Status', options: ['processing', 'settled'], get: s => s.status }]} cols={[
        { key: 'ref', label: 'Reference' }, ...(!isM ? [{ key: 'merchant', label: 'Merchant', render: (s: any) => uname(db, s.merchant), text: (s: any) => uname(db, s.merchant) }] : []),
        { key: 'created', label: 'Requested', render: s => dt(s.created), sort: s => s.created }, { key: 'bank', label: 'Bank' }, { key: 'amount', label: 'Amount', right: true, render: s => fmt(s.amount) }, { key: 'status', label: 'Status', render: s => <Badge v={s.status} /> },
        ...(!isM ? [{ key: 'act', label: '', render: (s: any) => s.status === 'processing' && <button className="btn-primary btn-sm" onClick={() => run(d => markSettled(d, s.id, me!.name), () => api.post(`/settlements/${s.id}/settle`), 'Marked as settled.')}>Mark settled</button> }] : [])]} />
      {open && <Modal title="Request settlement (simulated)" onClose={() => setOpen(false)}>
        <form onSubmit={async e => { e.preventDefault(); const r = await run(d => requestSettlement(d, me!.id, Number(amount), bank), () => api.post('/settlements', { amount: Number(amount), bank }), 'Settlement requested.'); if (r.ok) setOpen(false) }}>
          <Field label="Bank account"><select className="input" value={bank} onChange={e => setBank(e.target.value)}><option>HBL ****4821</option><option>Meezan ****7710</option></select></Field>
          <Field label="Amount (PKR)" hint={`Available: ${fmt(me!.balance)}`}><input className="input" type="number" min="1" value={amount} onChange={e => setAmount(e.target.value)} required /></Field>
          <button className="btn-primary w-full">Request settlement</button></form></Modal>}
    </>
  )
}
