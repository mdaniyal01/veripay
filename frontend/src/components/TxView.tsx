import { Download } from 'lucide-react'
import { Badge, Modal } from './ui'
import { useStore } from '../lib/store'
import { uname } from '../lib/ops'
import { download, dtt, fmt } from '../lib/utils'

export function receiptText(db: any, t: any) {
  return ['VERIPAY EMI – TRANSACTION RECEIPT', 'DEMO ENVIRONMENT – NO REAL MONEY OR FINANCIAL TRANSACTIONS', '', `Reference: ${t.ref}`, `Date: ${dtt(t.created)}`, `Type: ${t.type}`, `From: ${t.from ? uname(db, t.from) : 'External (simulated)'}`, `To: ${t.to ? uname(db, t.to) : 'External bank (simulated)'}`, `Amount: ${fmt(t.amount)}`, `Status: ${t.status}`, `Note: ${t.note || '-'}`].join('\n')
}
export function TxModal({ tx, onClose }: { tx: any; onClose: () => void }) {
  const { db } = useStore()
  const rows: [string, any][] = [['Reference', tx.ref], ['Date', dtt(tx.created)], ['Type', tx.type], ['From', tx.from ? uname(db, tx.from) : 'External (simulated)'], ['To', tx.to ? uname(db, tx.to) : 'External bank (simulated)'], ['Amount', fmt(tx.amount)], ['Status', <Badge v={tx.status} />], ['Note', tx.note || '–'], ['Risk score', `${tx.risk}/100${tx.flagged ? ' (flagged)' : ''}`]]
  return (
    <Modal title="Transaction receipt" onClose={onClose}>
      <dl className="text-sm divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>
      <button className="btn-ghost w-full mt-4" onClick={() => download(`receipt-${tx.ref}.txt`, receiptText(db, tx))}><Download size={15} />Download receipt</button>
    </Modal>
  )
}
