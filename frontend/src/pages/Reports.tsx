import { Download } from 'lucide-react'
import { useStore } from '../lib/store'
import { Card, PageHead } from '../components/ui'
import { downloadCSV, fmt } from '../lib/utils'
import { uname } from '../lib/ops'

export default function Reports() {
  const { db } = useStore()
  const R: [string, string, () => any[]][] = [
    ['Transaction report', 'All transactions with risk scores', () => db.txs.map(t => ({ reference: t.ref, date: new Date(t.created).toISOString(), type: t.type, from: t.from ? uname(db, t.from) : '', to: t.to ? uname(db, t.to) : '', amount: t.amount, status: t.status, risk: t.risk, flagged: t.flagged }))],
    ['AML alert report', 'Alerts, severity and case status', () => db.alerts.map(a => ({ type: a.type, subject: uname(db, a.subject), severity: a.severity, status: a.status, score: a.score, str_stage: a.str?.stage || '' }))],
    ['KYC status report', 'Applications by status', () => db.kyc.map(k => ({ applicant: k.business || k.fullName, status: k.status, submitted: new Date(k.created).toISOString(), reviewer: k.reviewedBy, reason: k.reason }))],
    ['Settlement report', 'Merchant payouts', () => db.settlements.map(s => ({ reference: s.ref, merchant: uname(db, s.merchant), amount: s.amount, status: s.status }))],
    ['Risk register', 'Risks with scores and owners', () => db.risks.map(r => ({ area: r.category, risk: r.title, likelihood: r.likelihood, impact: r.impact, score: r.likelihood * r.impact, owner: r.owner, status: r.status }))],
    ['Incident log', 'Security and operational incidents', () => db.incidents.map(i => ({ title: i.title, area: i.category, severity: i.severity, status: i.status, reporter: i.reporter }))],
    ['Dispute and refund report', 'Disputes and refund requests', () => [...db.disputes.map(d => ({ kind: 'dispute', reason: d.reason, status: d.status })), ...db.refunds.map(r => ({ kind: 'refund', reason: r.reason, status: r.status }))]]
  ]
  return (
    <>
      <PageHead title="Reports" sub="Download compliance and operations reports as CSV. All figures come from simulated demo data." />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{R.map(([t, s, f]) => <Card key={t}><h2>{t}</h2><p className="text-sm text-muted mt-1 mb-4">{s}</p><button className="btn-ghost btn-sm" onClick={() => downloadCSV(t.toLowerCase().replace(/\s+/g, '-') + '.csv', f())}><Download size={14} />Download CSV</button></Card>)}</div>
    </>
  )
}
