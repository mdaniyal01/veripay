import { useMemo, useState } from 'react'
import { Download, Pencil, Plus, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, Card, Confirm, DataTable, Field, Modal, PageHead, Stat, Tabs } from '../components/ui'
import { audit } from '../lib/ops'
import { dt, download, fmt, uid } from '../lib/utils'

const TABS = ['Overview', 'Policy & Appetite', 'Ownership', 'Inventories', 'Preventive Controls', 'Monitoring & Testing', 'Incident Response', 'Training', 'Board Reporting', 'SME Tools']
const CATS = ['AML', 'PS&EFT', 'PDP', 'PECA', 'Operational']

const getList = (d: any, path: string): any[] => path.split('.').reduce((o, k) => o[k], d)

type F = { key: string; label: string; type?: 'text' | 'number' | 'select' | 'textarea' | 'date'; options?: string[]; wide?: boolean }
function Crud({ title, path, fields, cols, defaults, empty }: { title: string; path: string; fields: F[]; cols: any[]; defaults: any; empty: string }) {
  const { db, act, me } = useStore(); const rows = getList(db, path); const [edit, setEdit] = useState<any>(null); const [del, setDel] = useState<any>(null)
  const save = () => {
    for (const f of fields) if (f.type !== 'date' && f.type !== 'number' && f.key !== 'detail' && !String(edit[f.key] ?? '').trim() && f.type !== 'select') return act(() => ({ ok: false, error: `${f.label} is required.` }))
    const r = act(d => { const l = getList(d, path); const rec = { ...edit }; fields.forEach(f => { if (f.type === 'number') rec[f.key] = Number(rec[f.key]); if (f.type === 'date') rec[f.key] = rec[f.key] ? new Date(rec[f.key]).getTime() : 0 })
      if (rec.id) { const i = l.findIndex(x => x.id === rec.id); l[i] = { ...l[i], ...rec } } else l.unshift({ ...rec, id: uid('x'), created: Date.now() })
      audit(d, me!.name, `${title} saved`, rec.name || rec.title || rec.area || ''); return { ok: true, msg: `${title} saved.` } }); if (r.ok) setEdit(null)
  }
  const toForm = (x: any) => { const o = { ...x }; fields.forEach(f => { if (f.type === 'date') o[f.key] = x[f.key] ? new Date(x[f.key]).toISOString().slice(0, 10) : '' }); return o }
  return (
    <>
      <div className="flex justify-end mb-3"><button className="btn-primary" onClick={() => setEdit({ ...defaults })}><Plus size={15} />Add</button></div>
      <DataTable rows={rows} empty={empty} cols={[...cols, { key: '_a', label: '', render: (r: any) => <div className="flex gap-1.5 justify-end"><button aria-label="Edit" className="btn-ghost btn-sm" onClick={() => setEdit(toForm(r))}><Pencil size={13} /></button><button aria-label="Delete" className="btn-ghost btn-sm text-bad" onClick={() => setDel(r)}><Trash2 size={13} /></button></div> }]} />
      {edit && <Modal title={`${edit.id ? 'Edit' : 'Add'} ${title.toLowerCase()}`} onClose={() => setEdit(null)} wide>
        <form onSubmit={e => { e.preventDefault(); save() }} className="grid sm:grid-cols-2 gap-x-3">
          {fields.map(f => <div key={f.key} className={f.wide || f.type === 'textarea' ? 'sm:col-span-2' : ''}><Field label={f.label}>
            {f.type === 'select' ? <select className="input" value={edit[f.key]} onChange={e => setEdit({ ...edit, [f.key]: e.target.value })}>{f.options!.map(o => <option key={o}>{o}</option>)}</select>
              : f.type === 'textarea' ? <textarea className="input" rows={3} value={edit[f.key] || ''} onChange={e => setEdit({ ...edit, [f.key]: e.target.value })} />
              : <input className="input" type={f.type || 'text'} value={edit[f.key] ?? ''} onChange={e => setEdit({ ...edit, [f.key]: e.target.value })} />}</Field></div>)}
          <div className="sm:col-span-2"><button className="btn-primary w-full">Save</button></div></form></Modal>}
      {del && <Confirm title={`Delete ${title.toLowerCase()}`} danger text="This record will be removed from the register." confirm="Delete" onYes={() => act(d => { const l = getList(d, path); l.splice(l.findIndex(x => x.id === del.id), 1); audit(d, me!.name, `${title} deleted`, ''); return { ok: true, msg: 'Deleted.' } })} onClose={() => setDel(null)} />}
    </>
  )
}

const sev = (s: number) => s >= 15 ? 'red' : s >= 8 ? 'amber' : 'green'
function useMetrics() {
  const { db } = useStore(); const now = Date.now()
  const rs = db.risks.map(r => r.likelihood * r.impact)
  const overall = rs.length ? Math.round((rs.reduce((a, b) => a + b, 0) / rs.length / 25) * 100) : 0
  const byCat = CATS.map(c => { const l = db.risks.filter(r => r.category === c); return { c, n: l.length, score: l.length ? Math.round(l.reduce((a, r) => a + r.likelihood * r.impact, 0) / l.length / 25 * 100) : 0 } })
  const merch = db.users.filter(u => u.role === 'merchant')
  const m = {
    AML: [['Open alerts', db.alerts.filter(a => ['open', 'reviewing'].includes(a.status)).length], ['High severity open', db.alerts.filter(a => a.severity === 'high' && a.status !== 'closed').length], ['KYC pending', db.kyc.filter(k => k.status === 'under_review').length], ['STR drafts', db.alerts.filter(a => a.str).length]],
    'PS&EFT': [['Settlements processing', db.settlements.filter(s => s.status === 'processing').length], ['Failed transactions', db.txs.filter(t => t.status === 'failed').length], ['Pending refunds', db.refunds.filter(r => r.status === 'pending').length], ['Open disputes', db.disputes.filter(d => d.status !== 'resolved').length]],
    PDP: [['Data requests pending', db.dataReqs.filter(r => r.status === 'pending').length], ['Requests older than 30d', db.dataReqs.filter(r => r.status === 'pending' && now - r.created > 30 * 864e5).length], ['Retention (months)', db.settings.retentionMonths], ['PDP incidents open', db.incidents.filter(i => i.category === 'PDP' && i.status !== 'closed').length]],
    PECA: [['Merchants with 2FA', merch.length ? Math.round(merch.filter(u => u.twoFA).length / merch.length * 100) + '%' : '–'], ['PECA incidents open', db.incidents.filter(i => i.category === 'PECA' && i.status !== 'closed').length], ['Suspended accounts', db.users.filter(u => u.status === 'suspended').length], ['Active sessions', db.sessions.length]]
  } as Record<string, any[]>
  const ctrl = db.cro.controls; const eff = ctrl.filter(c => c.status === 'Effective').length
  const compliance = ctrl.length ? Math.round(eff / ctrl.length * 100) : 0
  return { overall, byCat, m, compliance, high: db.risks.filter(r => r.likelihood * r.impact >= 15).length }
}

function Overview() {
  const { db } = useStore(); const { overall, byCat, m, compliance, high } = useMetrics(); const [cell, setCell] = useState<[number, number] | null>(null)
  const label = overall >= 50 ? 'High' : overall >= 30 ? 'Moderate' : 'Low'
  const inCell = cell ? db.risks.filter(r => r.likelihood === cell[0] && r.impact === cell[1]) : []
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5"><Stat label="Overall risk score" value={`${overall}/100`} hint={`${label} exposure`} tone={overall >= 50 ? 'bad' : overall >= 30 ? 'warn' : 'ok'} /><Stat label="Control effectiveness" value={`${compliance}%`} hint={`${db.cro.controls.length} controls inventoried`} /><Stat label="High risks" value={high} tone={high ? 'bad' : 'ok'} /><Stat label="Open incidents" value={db.incidents.filter(i => i.status !== 'closed').length} /></div>
      <div className="grid lg:grid-cols-2 gap-5 mb-5">
        <Card><h2 className="mb-3">Risk heatmap <span className="text-xs font-normal text-muted">(click a cell)</span></h2>
          <div className="grid grid-cols-[auto_repeat(5,1fr)] gap-1 text-xs">
            {[5, 4, 3, 2, 1].map(l => <div key={l} className="contents"><div className="flex items-center pr-2 text-muted">L{l}</div>{[1, 2, 3, 4, 5].map(i => { const n = db.risks.filter(r => r.likelihood === l && r.impact === i).length; const s = l * i; return <button key={i} onClick={() => setCell([l, i])} aria-label={`Likelihood ${l}, impact ${i}: ${n} risks`} className={`h-12 rounded font-medium border ${sel(s)} ${cell && cell[0] === l && cell[1] === i ? 'ring-2 ring-navy' : ''}`}>{n || ''}</button> })}</div>)}
            <div /><div className="col-span-5 text-center text-muted mt-1">Impact 1 → 5 · rows are likelihood</div></div>
          {cell && <div className="mt-3 text-sm border-t border-line pt-3">{inCell.length ? inCell.map(r => <div key={r.id} className="py-1">{r.title} <span className="text-muted">({r.category})</span></div>) : <span className="text-muted">No risks in this cell.</span>}</div>}</Card>
        <Card><h2 className="mb-3">Risk score by area</h2>{byCat.map(b => <div key={b.c} className="mb-3"><div className="flex justify-between text-sm"><span>{b.c}</span><span className="text-muted">{b.n} risks · {b.score}/100</span></div><div className="h-2 bg-canvas rounded mt-1"><div className={`h-full rounded ${b.score >= 50 ? 'bg-bad' : b.score >= 30 ? 'bg-warn' : 'bg-ok'}`} style={{ width: `${b.score}%` }} /></div></div>)}</Card>
      </div>
      <h2 className="mb-2">Risk dashboards</h2>
      <div className="grid md:grid-cols-2 gap-4">{Object.entries(m).map(([k, v]) => <Card key={k}><h2 className="mb-3">{k === 'PDP' ? 'PDP (data protection)' : k === 'PECA' ? 'PECA (cybercrime)' : k === 'AML' ? 'AML summary' : 'PS&EFT (payments)'}</h2><div className="grid grid-cols-2 gap-3">{v.map(([l, val]: any) => <div key={l}><div className="text-xs text-muted">{l}</div><div className="text-lg font-semibold text-navy">{val}</div></div>)}</div></Card>)}</div>
    </>
  )
}
const sel = (s: number) => s >= 15 ? 'bg-red-100 border-red-200 text-bad' : s >= 8 ? 'bg-amber-100 border-amber-200 text-warn' : 'bg-emerald-50 border-emerald-200 text-ok'

function SmeTools() {
  const { db, act, me } = useStore(); const [mode, setMode] = useState('Annual'); const [annual, setAnnual] = useState(''); const [monthly, setMonthly] = useState(''); const [q, setQ] = useState(['', '', '', ''])
  const total = mode === 'Annual' ? Number(annual) : mode === 'Monthly' ? Number(monthly) * 12 : q.reduce((a, b) => a + Number(b || 0), 0)
  const band = !(total > 0) ? null : total <= 30e6 ? 'Micro' : total <= 400e6 ? 'Small' : total <= 2e9 ? 'Medium' : 'Above SME range'
  const [smEdit, setSmEdit] = useState<any>(null)
  return (
    <>
      <div className="grid lg:grid-cols-2 gap-5">
        <Card><h2 className="mb-1">SME classification tool</h2><p className="text-xs text-muted mb-4">Thresholds are the reference values supplied in the project brief. They are not independently verified legal advice.</p>
          <Tabs tabs={['Annual', 'Monthly', 'Quarterly']} value={mode} onChange={setMode} />
          {mode === 'Annual' && <Field label="Annual turnover (PKR)"><input className="input" type="number" min="0" value={annual} onChange={e => setAnnual(e.target.value)} /></Field>}
          {mode === 'Monthly' && <Field label="Average monthly turnover (PKR)" hint="Multiplied by 12"><input className="input" type="number" min="0" value={monthly} onChange={e => setMonthly(e.target.value)} /></Field>}
          {mode === 'Quarterly' && <div className="grid grid-cols-2 gap-x-3">{q.map((v, i) => <Field key={i} label={`Quarter ${i + 1} (PKR)`}><input className="input" type="number" min="0" value={v} onChange={e => setQ(q.map((x, k) => k === i ? e.target.value : x))} /></Field>)}</div>}
          <div className="rounded-md bg-canvas p-4 mt-1"><div className="text-xs text-muted">Annual turnover</div><div className="text-xl font-semibold text-navy">{fmt(total || 0)}</div>
            <div className="mt-2 text-sm">{band ? <>Classification: <Badge v={band} tone={band === 'Above SME range' ? 'grey' : 'blue'} /></> : <span className="text-muted">Enter turnover to classify.</span>}</div></div>
          <table className="w-full text-sm mt-4"><thead><tr><th className="th">Category</th><th className="th">Annual turnover</th></tr></thead><tbody>{[['Micro', 'Up to PKR 30 million'], ['Small', 'PKR 30 million – 400 million'], ['Medium', 'PKR 400 million – 2 billion']].map(([a, b]) => <tr key={a} className={band === a ? 'bg-teal-50' : ''}><td className="td">{a}</td><td className="td">{b}</td></tr>)}</tbody></table></Card>
        <Card><h2 className="mb-1">SME onboarding snapshot</h2><p className="text-xs text-muted mb-3">Demo merchants classified by their completed payments received.</p>
          {db.users.filter(u => u.role === 'merchant').map(u => { const t = db.txs.filter(x => x.to === u.id && x.status === 'completed').reduce((a, x) => a + x.amount, 0); const b = t <= 30e6 ? 'Micro' : t <= 400e6 ? 'Small' : 'Medium'; return <div key={u.id} className="flex justify-between py-2 border-t border-line first:border-0 text-sm"><span>{u.business}</span><span className="text-muted">{fmt(t)} <Badge v={b} tone="blue" /></span></div> })}</Card>
      </div>
      <Card className="mt-5"><h2 className="mb-1">SMEDA resources</h2><p className="text-sm text-muted mb-4">Add the four SMEDA services or calculators once verified against SMEDA's own website. Nothing is pre-filled, so no unverified service names appear here. Official site: <a className="text-teal underline" href="https://smeda.org.pk" target="_blank" rel="noreferrer">smeda.org.pk</a></p>
        <div className="grid sm:grid-cols-2 gap-3">{db.cro.smeda.map((s, i) => <div key={s.id} className="rounded-md border border-line p-4">
          <div className="flex justify-between items-start"><div className="text-xs text-muted">Resource {i + 1}</div>{s.verified ? <Badge v="verified" /> : <Badge v="pending" />}</div>
          <div className="font-medium text-navy mt-1">{s.name || 'Not added yet'}</div><div className="text-xs text-muted mt-1">{s.description || 'Add name, link and a short description after verification.'}</div>
          {s.url && <a className="text-xs text-teal underline" href={s.url} target="_blank" rel="noreferrer">Open source page</a>}<div><button className="btn-ghost btn-sm mt-3" onClick={() => setSmEdit({ ...s })}>{s.name ? 'Edit' : 'Add details'}</button></div></div>)}</div></Card>
      {smEdit && <Modal title="SMEDA resource" onClose={() => setSmEdit(null)}><form onSubmit={e => { e.preventDefault(); if (!smEdit.name.trim()) return act(() => ({ ok: false, error: 'Enter the service name exactly as SMEDA lists it.' })); if (smEdit.url && !/^https?:\/\//.test(smEdit.url)) return act(() => ({ ok: false, error: 'Source link must start with https://' })); const r = act(d => { const x = d.cro.smeda.find(k => k.id === smEdit.id)!; Object.assign(x, smEdit); audit(d, me!.name, 'SMEDA resource updated', smEdit.name); return { ok: true, msg: 'SMEDA resource saved.' } }); if (r.ok) setSmEdit(null) }}>
        <Field label="Service or calculator name"><input className="input" value={smEdit.name} onChange={e => setSmEdit({ ...smEdit, name: e.target.value })} /></Field>
        <Field label="Source link (SMEDA page)"><input className="input" value={smEdit.url} onChange={e => setSmEdit({ ...smEdit, url: e.target.value })} placeholder="https://" /></Field>
        <Field label="What it does"><textarea className="input" rows={3} value={smEdit.description} onChange={e => setSmEdit({ ...smEdit, description: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm mb-4"><input type="checkbox" checked={smEdit.verified} onChange={e => setSmEdit({ ...smEdit, verified: e.target.checked })} />I verified this against SMEDA's official source</label>
        <button className="btn-primary w-full">Save</button></form></Modal>}
    </>
  )
}

function BoardReport() {
  const { db, me, act } = useStore(); const { overall, byCat, m, compliance, high } = useMetrics(); const [period, setPeriod] = useState('Q4 2026'); const [note, setNote] = useState('')
  const html = () => {
    const rows = [...db.risks].sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact).slice(0, 8).map(r => `<tr><td>${r.category}</td><td>${r.title}</td><td>${r.likelihood * r.impact}</td><td>${r.owner}</td><td>${r.status}</td></tr>`).join('')
    return `<!doctype html><html><head><meta charset="utf-8"><title>Board Risk Report ${period}</title><style>body{font:14px/1.5 system-ui;max-width:820px;margin:32px auto;color:#182230}h1{color:#0B1F3A}h2{color:#0B1F3A;border-bottom:1px solid #E4E9F0;padding-bottom:4px;margin-top:28px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #E4E9F0;padding:6px 8px;text-align:left}.d{background:#0B1F3A;color:#fff;padding:6px;text-align:center;font-size:12px}</style></head><body><div class="d">DEMO ENVIRONMENT – NO REAL MONEY OR FINANCIAL TRANSACTIONS</div><h1>VeriPay EMI – Board Risk Report</h1><p>Period: ${period} · Prepared by ${me!.name}, Chief Risk Officer · ${dt(Date.now())}</p><h2>1. Summary</h2><p>Overall risk score ${overall}/100. Control effectiveness ${compliance}%. High risks: ${high}. Open incidents: ${db.incidents.filter(i => i.status !== 'closed').length}.</p>${note ? `<p>${note}</p>` : ''}<h2>2. Risk by area</h2><table><tr><th>Area</th><th>Risks</th><th>Score</th></tr>${byCat.map(b => `<tr><td>${b.c}</td><td>${b.n}</td><td>${b.score}/100</td></tr>`).join('')}</table><h2>3. Key metrics</h2>${Object.entries(m).map(([k, v]) => `<p><b>${k}:</b> ${v.map((x: any) => `${x[0]} ${x[1]}`).join(' · ')}</p>`).join('')}<h2>4. Top risks</h2><table><tr><th>Area</th><th>Risk</th><th>Score</th><th>Owner</th><th>Status</th></tr>${rows}</table><h2>5. Controls and testing</h2><p>${db.cro.controls.length} controls; ${db.cro.tests.filter(t => t.result === 'Fail').length} failed test(s); ${db.cro.training.filter(t => t.status === 'Overdue').length} overdue training item(s).</p><p style="color:#667085;margin-top:32px">Prototype report generated from simulated data. Not a regulatory filing.</p></body></html>`
  }
  return (
    <>
      <Card className="mb-5 max-w-2xl"><h2 className="mb-3">Generate board risk report</h2>
        <Field label="Reporting period"><input className="input" value={period} onChange={e => setPeriod(e.target.value)} /></Field>
        <Field label="CRO commentary (optional)"><textarea className="input" rows={3} value={note} onChange={e => setNote(e.target.value)} /></Field>
        <button className="btn-primary" onClick={() => { if (!period.trim()) return act(() => ({ ok: false, error: 'Enter a reporting period.' })); const h = html(); act(d => { d.cro.reports.unshift({ id: uid('br'), title: `Board Risk Report ${period}`, period, created: Date.now(), by: me!.name, summary: `Score ${overall}/100, controls ${compliance}% effective`, html: h }); audit(d, me!.name, 'Board report generated', period); return { ok: true, msg: 'Report generated and downloaded.' } }); download(`board-risk-report-${period.replace(/\s+/g, '-')}.html`, h, 'text/html') }}><Download size={15} />Generate and download</button></Card>
      <h2 className="mb-2">Previous reports</h2>
      <DataTable searchable={false} rows={db.cro.reports} cols={[{ key: 'created', label: 'Created', render: r => dt(r.created) }, { key: 'title', label: 'Report' }, { key: 'by', label: 'By' }, { key: 'summary', label: 'Summary' }, { key: 'a', label: '', render: r => r.html ? <button className="btn-ghost btn-sm" onClick={() => download(`${r.title}.html`, r.html, 'text/html')}>Download</button> : <span className="text-xs text-muted">Archived</span> }]} />
    </>
  )
}

export default function Cro() {
  const [tab, setTab] = useState('Overview'); const { db } = useStore()
  const people = useMemo(() => [...new Set(db.users.filter(u => !['buyer', 'merchant'].includes(u.role)).map(u => u.name))], [db.users])
  return (
    <>
      <PageHead title="CRO Control Center" sub="Operating model for risk: policy, ownership, inventories, controls, monitoring, incidents, training and board reporting." />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'Overview' && <Overview />}
      {tab === 'Policy & Appetite' && <Crud title="Risk appetite" path="cro.appetite" empty="No appetite statements." defaults={{ category: 'AML', level: 'Low', statement: '', metric: '', threshold: '' }}
        fields={[{ key: 'category', label: 'Area', type: 'select', options: CATS }, { key: 'level', label: 'Appetite', type: 'select', options: ['Low', 'Moderate', 'High'] }, { key: 'statement', label: 'Statement', type: 'textarea' }, { key: 'metric', label: 'Metric' }, { key: 'threshold', label: 'Tolerance' }]}
        cols={[{ key: 'category', label: 'Area' }, { key: 'level', label: 'Appetite', render: (r: any) => <Badge v={r.level} /> }, { key: 'statement', label: 'Statement' }, { key: 'metric', label: 'Metric' }, { key: 'threshold', label: 'Tolerance' }]} />}
      {tab === 'Ownership' && <Crud title="Owner" path="cro.ownership" empty="No owners assigned." defaults={{ area: '', owner: people[0] || '', role: '', deputy: '' }}
        fields={[{ key: 'area', label: 'Risk area' }, { key: 'owner', label: 'Accountable owner' }, { key: 'role', label: 'Role' }, { key: 'deputy', label: 'Deputy' }]} cols={[{ key: 'area', label: 'Risk area' }, { key: 'owner', label: 'Owner' }, { key: 'role', label: 'Role' }, { key: 'deputy', label: 'Deputy' }]} />}
      {tab === 'Inventories' && <><p className="text-sm text-muted mb-3">The risk register. Score = likelihood × impact (1–25).</p><Crud title="Risk" path="risks" empty="No risks recorded." defaults={{ category: 'AML', title: '', likelihood: 3, impact: 3, owner: people[0] || '', status: 'Open' }}
        fields={[{ key: 'title', label: 'Risk description', wide: true }, { key: 'category', label: 'Area', type: 'select', options: CATS }, { key: 'owner', label: 'Owner' }, { key: 'likelihood', label: 'Likelihood (1-5)', type: 'select', options: ['1', '2', '3', '4', '5'] }, { key: 'impact', label: 'Impact (1-5)', type: 'select', options: ['1', '2', '3', '4', '5'] }, { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Mitigating', 'Accepted', 'Closed'] }]}
        cols={[{ key: 'category', label: 'Area' }, { key: 'title', label: 'Risk' }, { key: 'score', label: 'Score', render: (r: any) => <Badge v={String(r.likelihood * r.impact)} tone={sev(r.likelihood * r.impact)} />, sort: (r: any) => r.likelihood * r.impact }, { key: 'owner', label: 'Owner' }, { key: 'status', label: 'Status', render: (r: any) => <Badge v={r.status} /> }]} /></>}
      {tab === 'Preventive Controls' && <Crud title="Control" path="cro.controls" empty="No controls recorded." defaults={{ name: '', type: 'Preventive', category: 'AML', status: 'Effective', lastTested: '' }}
        fields={[{ key: 'name', label: 'Control', wide: true }, { key: 'type', label: 'Type', type: 'select', options: ['Preventive', 'Detective', 'Corrective'] }, { key: 'category', label: 'Area', type: 'select', options: CATS }, { key: 'status', label: 'Status', type: 'select', options: ['Effective', 'Partially effective', 'Ineffective', 'Not tested'] }, { key: 'lastTested', label: 'Last tested', type: 'date' }]}
        cols={[{ key: 'name', label: 'Control' }, { key: 'type', label: 'Type' }, { key: 'category', label: 'Area' }, { key: 'status', label: 'Status', render: (r: any) => <Badge v={r.status} /> }, { key: 'lastTested', label: 'Last tested', render: (r: any) => r.lastTested ? dt(r.lastTested) : 'Never' }]} />}
      {tab === 'Monitoring & Testing' && <Crud title="Test" path="cro.tests" empty="No tests recorded." defaults={{ name: '', frequency: 'Quarterly', owner: people[0] || '', result: 'Pass', date: '' }}
        fields={[{ key: 'name', label: 'Test', wide: true }, { key: 'frequency', label: 'Frequency', type: 'select', options: ['Monthly', 'Quarterly', 'Half-yearly', 'Yearly'] }, { key: 'owner', label: 'Owner' }, { key: 'result', label: 'Latest result', type: 'select', options: ['Pass', 'Pass with findings', 'Fail', 'Not run'] }, { key: 'date', label: 'Date', type: 'date' }]}
        cols={[{ key: 'name', label: 'Test' }, { key: 'frequency', label: 'Frequency' }, { key: 'owner', label: 'Owner' }, { key: 'result', label: 'Result', render: (r: any) => <Badge v={r.result} /> }, { key: 'date', label: 'Date', render: (r: any) => r.date ? dt(r.date) : '–' }]} />}
      {tab === 'Incident Response' && <Crud title="Incident" path="incidents" empty="No incidents." defaults={{ title: '', category: 'PECA', severity: 'medium', status: 'reported', reporter: '', detail: '', timeline: [] }}
        fields={[{ key: 'title', label: 'Title', wide: true }, { key: 'category', label: 'Area', type: 'select', options: CATS }, { key: 'severity', label: 'Severity', type: 'select', options: ['low', 'medium', 'high'] }, { key: 'status', label: 'Status', type: 'select', options: ['reported', 'investigating', 'contained', 'closed'] }, { key: 'detail', label: 'Details', type: 'textarea' }]}
        cols={[{ key: 'created', label: 'Date', render: (r: any) => dt(r.created) }, { key: 'title', label: 'Incident' }, { key: 'category', label: 'Area' }, { key: 'severity', label: 'Severity', render: (r: any) => <Badge v={r.severity} /> }, { key: 'status', label: 'Status', render: (r: any) => <Badge v={r.status} /> }]} />}
      {tab === 'Training' && <Crud title="Training record" path="cro.training" empty="No training records." defaults={{ person: people[0] || '', course: '', date: '', status: 'Scheduled', score: 0 }}
        fields={[{ key: 'person', label: 'Person' }, { key: 'course', label: 'Course' }, { key: 'date', label: 'Date', type: 'date' }, { key: 'status', label: 'Status', type: 'select', options: ['Scheduled', 'Completed', 'Overdue'] }, { key: 'score', label: 'Score (0-100)', type: 'number' }]}
        cols={[{ key: 'person', label: 'Person' }, { key: 'course', label: 'Course' }, { key: 'date', label: 'Date', render: (r: any) => r.date ? dt(r.date) : '–' }, { key: 'status', label: 'Status', render: (r: any) => <Badge v={r.status} /> }, { key: 'score', label: 'Score', right: true, render: (r: any) => r.score || '–' }]} />}
      {tab === 'Board Reporting' && <BoardReport />}
      {tab === 'SME Tools' && <SmeTools />}
    </>
  )
}
