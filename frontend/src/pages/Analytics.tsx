import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useStore } from '../lib/store'
import { Card, DataTable, PageHead, Stat, Tabs } from '../components/ui'
import { fmt, fmtShort, downloadCSV } from '../lib/utils'
import { series } from '../lib/analytics'
import { uname } from '../lib/ops'

export default function Analytics() {
  const { me, db } = useStore(); const [range, setRange] = useState<any>('Monthly')
  const data = series(db, me!.id, range)
  const rev = db.txs.filter(t => t.to === me!.id && t.status === 'completed' && ['invoice', 'order', 'transfer'].includes(t.type))
  const map: Record<string, { id: string; name: string; paid: number; count: number }> = {}
  rev.forEach(t => { if (!t.from) return; const m = (map[t.from] ||= { id: t.from, name: uname(db, t.from), paid: 0, count: 0 }); m.paid += t.amount; m.count++ })
  const customers = Object.values(map)
  const orders = db.orders.filter(o => o.seller === me!.id)
  return (
    <>
      <PageHead title="Business analytics" sub="Revenue, customers and sales from your store and invoices." actions={<button className="btn-ghost" onClick={() => downloadCSV('customers.csv', customers)}>Download customers</button>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5"><Stat label="Total revenue" value={fmt(rev.reduce((a, t) => a + t.amount, 0))} /><Stat label="Customers" value={customers.length} /><Stat label="Orders" value={orders.length} /><Stat label="Average order" value={fmt(orders.length ? orders.reduce((a, o) => a + o.total, 0) / orders.length : 0)} /></div>
      <Card className="mb-5"><div className="flex justify-between items-center"><h2>Revenue</h2><div className="w-60"><Tabs tabs={['Weekly', 'Monthly', 'Yearly']} value={range} onChange={setRange} /></div></div>
        <div className="h-64 -mt-4"><ResponsiveContainer><BarChart data={data} margin={{ left: -10 }}><CartesianGrid stroke="#E4E9F0" vertical={false} /><XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} /><YAxis fontSize={12} tickFormatter={fmtShort} tickLine={false} axisLine={false} /><Tooltip formatter={(v: any) => fmt(v)} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} /><Bar name="Received" dataKey="received" fill="#087F8C" radius={[4, 4, 0, 0]} /><Bar name="Sent" dataKey="sent" fill="#0B1F3A" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
      <h2 className="mb-2">Customers</h2>
      <DataTable rows={customers} empty="No customers yet." cols={[{ key: 'name', label: 'Customer' }, { key: 'count', label: 'Payments', right: true }, { key: 'paid', label: 'Total paid', right: true, render: c => fmt(c.paid) }]} />
    </>
  )
}
