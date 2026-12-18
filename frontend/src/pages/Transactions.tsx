import { useState } from 'react'
import { Download, Flag } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, Modal, DataTable, PageHead, Field } from '../components/ui'
import { txCols } from './Wallet'
import { TxModal } from '../components/TxView'
import { downloadCSV, dtt, fmt } from '../lib/utils'
import { flagTx, requestRefund, raiseDispute, uname } from '../lib/ops'
import { mine } from '../lib/analytics'
import { apiMode } from '../lib/api'

export default function Transactions() {
  const { me, db, act } = useStore(); const [tx, setTx] = useState<any>(null); const [flag, setFlag] = useState<any>(null)
  const staff = !['merchant', 'buyer'].includes(me!.role); const canFlag = ['super_admin', 'compliance'].includes(me!.role)
  const rows = staff ? db.txs : mine(db, me!.id)
  const cols: any[] = staff ? [
    { key: 'created', label: 'Date', render: (t: any) => dtt(t.created), sort: (t: any) => t.created }, { key: 'ref', label: 'Reference' }, { key: 'type', label: 'Type' },
    { key: 'from', label: 'From', render: (t: any) => t.from ? uname(db, t.from) : '—', text: (t: any) => t.from ? uname(db, t.from) : '' }, { key: 'to', label: 'To', render: (t: any) => t.to ? uname(db, t.to) : '—', text: (t: any) => t.to ? uname(db, t.to) : '' },
    { key: 'amount', label: 'Amount', right: true, render: (t: any) => fmt(t.amount) }, { key: 'risk', label: 'Risk', render: (t: any) => <Badge v={t.risk >= 70 ? 'high' : t.risk >= 40 ? 'medium' : 'low'} tone={t.risk >= 70 ? 'red' : t.risk >= 40 ? 'amber' : 'green'} /> , sort: (t: any) => t.risk },
    { key: 'status', label: 'Status', render: (t: any) => <><Badge v={t.status} />{t.flagged && <Flag size={13} className="inline ml-1.5 text-bad" aria-label="Flagged" />}</> }
  ] : txCols(db, me!.id)
  return (
    <>
      <PageHead title="Transactions" sub={staff ? 'All demo transactions on the platform, with risk scores.' : 'Every payment in and out of your wallet. Select a row for the receipt.'}
        actions={<button className="btn-ghost" onClick={() => downloadCSV('transactions.csv', rows.map(t => ({ date: new Date(t.created).toISOString(), reference: t.ref, type: t.type, from: t.from ? uname(db, t.from) : '', to: t.to ? uname(db, t.to) : '', amount: t.amount, status: t.status, risk: t.risk })))}><Download size={15} />Download report</button>} />
      <DataTable rows={rows} cols={cols} onRow={setTx} pageSize={10} filters={[{ label: 'Type', options: ['transfer', 'invoice', 'order', 'topup', 'withdraw', 'refund'], get: t => t.type }, { label: 'Status', options: ['completed', 'pending', 'failed'], get: t => t.status }]} />
      {tx && !flag && (
        <Modal title="Transaction receipt" onClose={() => setTx(null)}>
          <TxBody tx={tx} />
          <div className="flex flex-wrap gap-2 mt-4">
            {!apiMode && tx.from === me!.id && tx.status === 'completed' && ['transfer', 'invoice', 'order'].includes(tx.type) && <button className="btn-ghost btn-sm" onClick={() => setFlag({ k: 'refund', tx })}>Request refund</button>}
            {!apiMode && (tx.from === me!.id || tx.to === me!.id) && tx.status === 'completed' && <button className="btn-ghost btn-sm" onClick={() => setFlag({ k: 'dispute', tx })}>Raise dispute</button>}
            {!apiMode && canFlag && !tx.flagged && <button className="btn-ghost btn-sm" onClick={() => setFlag({ k: 'flag', tx })}><Flag size={13} />Flag for AML review</button>}
          </div>
        </Modal>)}
      {tx && flag && <ReasonModal flag={flag} onClose={() => { setFlag(null); setTx(null) }} />}
    </>
  )
}
function TxBody({ tx }: any) { return <TxModalInline tx={tx} /> }
import { Download as D2 } from 'lucide-react'
import { download } from '../lib/utils'
import { receiptText } from '../components/TxView'
function TxModalInline({ tx }: any) {
  const { db } = useStore()
  const rows: [string, any][] = [['Reference', tx.ref], ['Date', dtt(tx.created)], ['Type', tx.type], ['From', tx.from ? uname(db, tx.from) : 'External (simulated)'], ['To', tx.to ? uname(db, tx.to) : 'External bank (simulated)'], ['Amount', fmt(tx.amount)], ['Status', <Badge v={tx.status} />], ['Risk score', `${tx.risk}/100`]]
  return <><dl className="text-sm divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>
    <button className="btn-ghost w-full mt-3" onClick={() => download(`receipt-${tx.ref}.txt`, receiptText(db, tx))}><D2 size={15} />Download receipt</button></>
}
function ReasonModal({ flag, onClose }: any) {
  const { me, act } = useStore(); const [reason, setReason] = useState(''); const [amt, setAmt] = useState(String(flag.tx.amount))
  const title = flag.k === 'refund' ? 'Request refund' : flag.k === 'dispute' ? 'Raise dispute' : 'Flag transaction'
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); const r = act(d => flag.k === 'refund' ? requestRefund(d, me!.id, flag.tx.id, reason, Number(amt)) : flag.k === 'dispute' ? raiseDispute(d, me!.id, flag.tx.id, reason) : flagTx(d, flag.tx.id, me!.name, reason)); if (r.ok) onClose() }}>
        {flag.k === 'refund' && <Field label="Refund amount (PKR)"><input className="input" type="number" value={amt} onChange={e => setAmt(e.target.value)} /></Field>}
        <Field label={flag.k === 'flag' ? 'Why is this suspicious?' : 'What went wrong?'}><textarea className="input min-h-[90px]" value={reason} onChange={e => setReason(e.target.value)} required /></Field>
        <button className="btn-primary w-full">Submit</button>
      </form>
    </Modal>
  )
}
