import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowDownToLine, ArrowUpFromLine, Download, Send } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, Card, DataTable, Field, Modal, PageHead, Stat, Tabs } from '../components/ui'
import { dtt, downloadCSV, fmt } from '../lib/utils'
import { limitsFor, sentToday, topUp, transfer, uname, withdraw } from '../lib/ops'
import { mine } from '../lib/analytics'
import { TxModal } from '../components/TxView'
import { api } from '../lib/api'

export const txCols = (db: any, meId: string) => [
  { key: 'created', label: 'Date', render: (t: any) => dtt(t.created), sort: (t: any) => t.created },
  { key: 'ref', label: 'Reference' }, { key: 'type', label: 'Type', render: (t: any) => <span className="capitalize">{t.type}</span> },
  { key: 'party', label: 'Counterparty', render: (t: any) => t.from === meId ? (t.to ? uname(db, t.to) : 'Bank (simulated)') : (t.from ? uname(db, t.from) : 'Top-up (simulated)'), text: (t: any) => (t.from === meId ? uname(db, t.to) : uname(db, t.from)) },
  { key: 'amount', label: 'Amount', right: true, render: (t: any) => <span className={t.to === meId ? 'text-ok font-medium' : ''}>{t.to === meId ? '+' : '−'}{fmt(t.amount)}</span> },
  { key: 'status', label: 'Status', render: (t: any) => <Badge v={t.status} /> }
]

export default function Wallet() {
  const { me, db, act } = useStore(); const [sp, setSp] = useSearchParams()
  const [modal, setModal] = useState<string | null>(null); const [tab, setTab] = useState('Transactions'); const [tx, setTx] = useState<any>(null)
  useEffect(() => { const a = sp.get('a'); if (a) { setModal(a); setSp({}, { replace: true }) } }, [])
  const lim = limitsFor(db, me!); const used = sentToday(db, me!.id)
  const my = mine(db, me!.id)
  const rows = tab === 'Pending' ? my.filter(t => t.status === 'pending') : tab === 'Refunds' ? my.filter(t => t.type === 'refund') : my
  const refundReqs = db.refunds.filter(r => r.by === me!.id || r.against === me!.id)
  const recipients = db.users.filter(u => u.id !== me!.id && ['merchant', 'buyer'].includes(u.role) && u.status === 'active')
  return (
    <>
      <PageHead title="Wallet" sub="A simulated e-money wallet. Balances are demo values and cannot be withdrawn to a real bank."
        actions={<><button className="btn-primary" onClick={() => setModal('send')}><Send size={15} />Send money</button><button className="btn-ghost" onClick={() => setModal('add')}><ArrowDownToLine size={15} />Add money</button><button className="btn-ghost" onClick={() => setModal('withdraw')}><ArrowUpFromLine size={15} />Withdraw</button></>} />
      <div className="grid lg:grid-cols-3 gap-4 mb-5">
        <div className="lg:col-span-1 rounded-lg bg-navy text-white p-5">
          <div className="text-xs text-white/60">Available balance · demo</div><div className="text-3xl font-semibold mt-1">{fmt(me!.balance)}</div>
          <div className="text-xs text-white/60 mt-4">Wallet ID: VP-{me!.id.replace('u_', '').toUpperCase().slice(0, 8)}</div>
        </div>
        <Card className="lg:col-span-2">
          <h2 className="mb-3">Your demo limits <span className="text-xs font-normal text-muted">({me!.kyc === 'verified' ? 'verified tier' : 'unverified tier: complete KYC to raise'})</span></h2>
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div><div className="text-muted text-xs">Per transaction</div><div className="font-semibold">{fmt(lim.perTx)}</div></div>
            <div><div className="text-muted text-xs">Daily ({fmt(used)} used)</div><div className="font-semibold">{fmt(lim.daily)}</div>
              <div className="h-1.5 bg-canvas rounded mt-1.5" role="progressbar" aria-valuenow={Math.round((used / lim.daily) * 100)} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-teal rounded" style={{ width: `${Math.min(100, (used / lim.daily) * 100)}%` }} /></div></div>
          </div>
          <button className="btn-ghost btn-sm mt-4" onClick={() => downloadCSV('wallet-statement.csv', my.map(t => ({ date: new Date(t.created).toISOString(), reference: t.ref, type: t.type, direction: t.to === me!.id ? 'credit' : 'debit', amount: t.amount, status: t.status, counterparty: t.from === me!.id ? uname(db, t.to) : uname(db, t.from) })))}><Download size={14} />Download statement (CSV)</button>
        </Card>
      </div>
      <Tabs tabs={['Transactions', 'Pending', 'Refunds']} value={tab} onChange={setTab} />
      <DataTable rows={rows} cols={txCols(db, me!.id)} onRow={setTx} filters={[{ label: 'Type', options: ['transfer', 'invoice', 'order', 'topup', 'withdraw', 'refund'], get: t => t.type }]} empty="No transactions here yet." />
      {tab === 'Refunds' && <div className="mt-5"><h2 className="mb-2">Refund requests</h2><DataTable searchable={false} rows={refundReqs} empty="No refund requests." cols={[{ key: 'created', label: 'Date', render: r => dtt(r.created) }, { key: 'reason', label: 'Reason' }, { key: 'amount', label: 'Amount', render: r => fmt(r.amount), right: true }, { key: 'status', label: 'Status', render: r => <Badge v={r.status} /> }]} /></div>}
      {tx && <TxModal tx={tx} onClose={() => setTx(null)} />}
      {modal === 'send' && <SendModal recipients={recipients} onClose={() => setModal(null)} />}
      {(modal === 'add' || modal === 'withdraw') && <MoneyModal kind={modal} onClose={() => setModal(null)} />}
    </>
  )
}
function SendModal({ recipients, onClose }: any) {
  const { run, me } = useStore(); const [to, setTo] = useState(''); const [amount, setAmount] = useState(''); const [note, setNote] = useState('')
  return (
    <Modal title="Send money" onClose={onClose}>
      <form onSubmit={async e => { e.preventDefault(); const r = await run(d => transfer(d, me!.id, to, Number(amount), note), () => api.post('/wallet/transfer', { to, amount: Number(amount), note }), 'Payment sent.'); if (r.ok) onClose() }}>
        <Field label="Recipient"><select className="input" value={to} onChange={e => setTo(e.target.value)} required><option value="">Choose recipient</option>{recipients.map((u: any) => <option key={u.id} value={u.id}>{u.business || u.name}{u.city ? ` · ${u.city}` : ''}</option>)}</select></Field>
        <Field label="Amount (PKR)"><input className="input" type="number" min="1" value={amount} onChange={e => setAmount(e.target.value)} required /></Field>
        <Field label="Note (optional)"><input className="input" value={note} onChange={e => setNote(e.target.value)} /></Field>
        <button className="btn-primary w-full">Send payment</button>
      </form>
    </Modal>
  )
}
function MoneyModal({ kind, onClose }: any) {
  const { run, me } = useStore(); const add = kind === 'add'
  const [amount, setAmount] = useState(''); const [m, setM] = useState(add ? 'Debit card (simulated)' : 'HBL ****4821 (simulated)')
  return (
    <Modal title={add ? 'Add money (simulated)' : 'Withdraw (simulated)'} onClose={onClose}>
      <p className="text-xs text-muted mb-4">No real money moves. This only changes the demo balance.</p>
      <form onSubmit={async e => { e.preventDefault(); const r = await run(d => add ? topUp(d, me!.id, Number(amount), m) : withdraw(d, me!.id, Number(amount), m), () => api.post(add ? '/wallet/topup' : '/wallet/withdraw', { amount: Number(amount) }), add ? 'Money added to your demo wallet.' : 'Withdrawal recorded.'); if (r.ok) onClose() }}>
        <Field label={add ? 'Funding source' : 'Destination bank account'}><select className="input" value={m} onChange={e => setM(e.target.value)}>{(add ? ['Debit card (simulated)', 'Bank transfer (simulated)', 'Raast-style transfer (simulated)'] : ['HBL ****4821 (simulated)', 'Meezan ****7710 (simulated)']).map(o => <option key={o}>{o}</option>)}</select></Field>
        <Field label="Amount (PKR)"><input className="input" type="number" min="1" value={amount} onChange={e => setAmount(e.target.value)} required /></Field>
        <button className="btn-primary w-full">{add ? 'Add to demo wallet' : 'Withdraw from demo wallet'}</button>
      </form>
    </Modal>
  )
}
