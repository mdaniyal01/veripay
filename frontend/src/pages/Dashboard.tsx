import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts'
import { ArrowDownToLine, ArrowUpFromLine, FilePlus2, HandCoins, Plus, Send } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, Card, DataTable, PageHead, Stat, Tabs } from '../components/ui'
import { fmt, fmtShort, dtt, ROLE_LABEL, lastMonths } from '../lib/utils'
import { COLORS, mine, series, statusDist } from '../lib/analytics'
import { uname } from '../lib/ops'
import { TxModal } from '../components/TxView'

const tip = { contentStyle: { borderRadius: 8, border: '1px solid #E4E9F0', fontSize: 12 }, formatter: (v: any) => fmt(v) }

export default function Dashboard() {
  const { me, db } = useStore()
  if (!me) return null
  if (me.role === 'merchant' || me.role === 'buyer') return <UserDash />
  return <StaffDash />
}

function UserDash() {
  const { me, db } = useStore(); const [range, setRange] = useState<any>('Monthly'); const [tx, setTx] = useState<any>(null)
  const my = mine(db, me!.id); const done = my.filter(t => t.status === 'completed')
  const recv = done.filter(t => t.to === me!.id && ['transfer', 'invoice', 'order'].includes(t.type)).reduce((a, t) => a + t.amount, 0)
  const sent = done.filter(t => t.from === me!.id && ['transfer', 'invoice', 'order'].includes(t.type)).reduce((a, t) => a + t.amount, 0)
  const pendingSet = db.settlements.filter(s => s.merchant === me!.id && s.status === 'processing').reduce((a, s) => a + s.amount, 0)
  const m0 = lastMonths(1)[0]
  const monthRev = done.filter(t => t.to === me!.id && t.created >= m0.start && ['transfer', 'invoice', 'order'].includes(t.type)).reduce((a, t) => a + t.amount, 0)
  const customers = new Set(db.txs.filter(t => t.to === me!.id && t.from).map(t => t.from)).size
  const pendingOrders = db.orders.filter(o => (me!.role === 'merchant' ? o.seller : o.buyer) === me!.id && ['placed', 'confirmed'].includes(o.status)).length
  const data = series(db, me!.id, range)
  return (
    <>
      <PageHead title={`Welcome back, ${me!.name.split(' ')[0]}`} sub="Balances and activity below are simulated demo data." />
      {me!.kyc !== 'verified' && <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 text-sm px-4 py-3 text-warn">Your verification is {me!.kyc.replace('_', ' ')}. Lower demo limits apply until it is approved. <Link className="underline font-medium" to="/kyc">Open verification</Link></div>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Stat label="Wallet balance (demo)" value={fmt(me!.balance)} />
        <Stat label="Payments received" value={fmt(recv)} />
        <Stat label="Payments sent" value={fmt(sent)} />
        <Stat label="Pending settlements" value={fmt(pendingSet)} />
        <Stat label="Transactions" value={my.length} />
        <Stat label="Revenue this month" value={fmt(monthRev)} />
        <Stat label={me!.role === 'merchant' ? 'Active customers' : 'Sellers paid'} value={me!.role === 'merchant' ? customers : new Set(db.txs.filter(t => t.from === me!.id && t.to).map(t => t.to)).size} />
        <Stat label="Pending orders" value={pendingOrders} />
      </div>
      <Card className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2"><h2>Money in and out</h2><div className="w-60"><Tabs tabs={['Weekly', 'Monthly', 'Yearly']} value={range} onChange={setRange} /></div></div>
        <div className="h-64 -mt-4"><ResponsiveContainer><AreaChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
          <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#087F8C" stopOpacity={.25} /><stop offset="100%" stopColor="#087F8C" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="#E4E9F0" vertical={false} /><XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} /><YAxis fontSize={12} tickLine={false} axisLine={false} tickFormatter={fmtShort} />
          <Tooltip {...tip} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Area name="Received" type="monotone" dataKey="received" stroke="#087F8C" fill="url(#g1)" strokeWidth={2} /><Area name="Sent" type="monotone" dataKey="sent" stroke="#0B1F3A" fill="none" strokeWidth={2} />
        </AreaChart></ResponsiveContainer></div>
      </Card>
      <div className="grid lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-1">
          <h2 className="mb-3">Quick actions</h2>
          <div className="grid grid-cols-2 gap-2">
            {[['/wallet?a=send', 'Send payment', Send], ['/payments?new=1', 'Request payment', HandCoins], ['/wallet?a=add', 'Add money', ArrowDownToLine], ['/wallet?a=withdraw', 'Withdraw', ArrowUpFromLine],
              ...(me!.role === 'merchant' ? [['/invoices?new=1', 'Create invoice', FilePlus2], ['/my-store?new=1', 'Add product', Plus]] : [['/marketplace', 'Browse products', Plus]])].map(([to, l, I]: any) => (
              <Link key={l} to={to} className="flex flex-col gap-1.5 rounded-md border border-line p-3 text-sm hover:border-teal hover:bg-teal-50"><I size={17} className="text-teal" />{l}</Link>))}
          </div>
          <h2 className="mt-5 mb-1">Transaction status</h2>
          <div className="h-44"><ResponsiveContainer><PieChart><Pie data={statusDist(db, me!.id)} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} paddingAngle={2}>{statusDist(db, me!.id).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} /></PieChart></ResponsiveContainer></div>
        </Card>
        <div className="lg:col-span-2">
          <div className="flex justify-between items-center mb-2"><h2>Recent transactions</h2><Link to="/transactions" className="text-sm text-teal">View all</Link></div>
          <DataTable searchable={false} pageSize={6} rows={my.slice(0, 30)} onRow={setTx} cols={[
            { key: 'ref', label: 'Reference' },
            { key: 'party', label: 'Counterparty', render: t => t.from === me!.id ? uname(db, t.to) : t.from ? uname(db, t.from) : 'Wallet top-up', text: t => '' },
            { key: 'amount', label: 'Amount', right: true, render: t => <span className={t.to === me!.id ? 'text-ok' : ''}>{t.to === me!.id ? '+' : '−'}{fmt(t.amount)}</span> },
            { key: 'status', label: 'Status', render: t => <Badge v={t.status} /> }]} />
        </div>
      </div>
      {tx && <TxModal tx={tx} onClose={() => setTx(null)} />}
    </>
  )
}

function StaffDash() {
  const { me, db } = useStore()
  const vol = db.txs.filter(t => t.status === 'completed' && ['transfer', 'invoice', 'order'].includes(t.type)).reduce((a, t) => a + t.amount, 0)
  const openAlerts = db.alerts.filter(a => a.status === 'open' || a.status === 'reviewing').length
  const pendingKyc = db.kyc.filter(k => k.status === 'under_review').length
  const months = lastMonths(6).map(m => ({ label: m.key, volume: db.txs.filter(t => t.status === 'completed' && t.created >= m.start && t.created < m.end && ['transfer', 'invoice', 'order'].includes(t.type)).reduce((a, t) => a + t.amount, 0), count: db.txs.filter(t => t.created >= m.start && t.created < m.end).length }))
  const merchants = db.users.filter(u => u.role === 'merchant').map(u => ({ name: u.business!, volume: db.txs.filter(t => t.status === 'completed' && (t.to === u.id)).reduce((a, t) => a + t.amount, 0) }))
  const risk = db.risks.filter(r => r.likelihood * r.impact >= 15).length
  return (
    <>
      <PageHead title={`${ROLE_LABEL[me!.role]} overview`} sub="Platform-wide figures from the shared demo dataset." />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Stat label="Total transactions" value={db.txs.length} />
        <Stat label="Payment volume" value={fmt(vol)} />
        <Stat label="Open fraud / AML alerts" value={openAlerts} tone={openAlerts ? 'warn' : 'ok'} />
        <Stat label="Pending KYC applications" value={pendingKyc} tone={pendingKyc ? 'warn' : 'ok'} />
        <Stat label="Users" value={db.users.length} /><Stat label="Open disputes" value={db.disputes.filter(d => d.status !== 'resolved').length} />
        <Stat label="High risks in register" value={risk} tone={risk ? 'bad' : 'ok'} /><Stat label="Open incidents" value={db.incidents.filter(i => i.status !== 'closed').length} />
      </div>
      <div className="grid lg:grid-cols-2 gap-5 mb-5">
        <Card><h2 className="mb-3">Monthly payment volume</h2><div className="h-60"><ResponsiveContainer><BarChart data={months} margin={{ left: -10 }}><CartesianGrid stroke="#E4E9F0" vertical={false} /><XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} /><YAxis fontSize={12} tickFormatter={fmtShort} tickLine={false} axisLine={false} /><Tooltip {...tip} /><Bar dataKey="volume" name="Volume" fill="#087F8C" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
        <Card><h2 className="mb-3">Merchant activity (received)</h2><div className="h-60"><ResponsiveContainer><BarChart data={merchants} layout="vertical" margin={{ left: 20 }}><CartesianGrid stroke="#E4E9F0" horizontal={false} /><XAxis type="number" fontSize={12} tickFormatter={fmtShort} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="name" fontSize={12} width={110} tickLine={false} axisLine={false} /><Tooltip {...tip} /><Bar dataKey="volume" name="Received" fill="#0B1F3A" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div></Card>
        <Card><h2 className="mb-3">Transaction status distribution</h2><div className="h-56"><ResponsiveContainer><PieChart><Pie data={statusDist(db, null)} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>{statusDist(db, null).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} /></PieChart></ResponsiveContainer></div></Card>
        <Card><h2 className="mb-3">Latest alerts and cases</h2>
          {db.alerts.slice(0, 5).map(a => <div key={a.id} className="flex items-center justify-between py-2 border-t border-line first:border-0 text-sm"><div><div className="font-medium">{a.type}</div><div className="text-xs text-muted">{uname(db, a.subject)} · {dtt(a.created)}</div></div><Badge v={a.severity} /></div>)}
          <Link className="text-sm text-teal mt-2 inline-block" to="/aml">Open AML cases</Link></Card>
      </div>
    </>
  )
}
