import { useState } from 'react'
import { FileUp } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, Card, Field, PageHead } from '../components/ui'
import { submitKyc } from '../lib/ops'
import { dt } from '../lib/utils'

export default function Kyc() {
  const { me, db, act } = useStore(); const rec = db.kyc.find(k => k.userId === me!.id)
  const [f, setF] = useState<any>({ cnic: '', fullName: me!.name, business: me!.business || '', regNo: '', address: '', docs: [] }); const [edit, setEdit] = useState(false)
  const set = (k: string, v: any) => setF({ ...f, [k]: v })
  const showForm = !rec || edit || rec.status === 'rejected'
  const sample = ['cnic_front_sample.jpg', 'cnic_back_sample.jpg', 'business_registration_sample.pdf', 'utility_bill_sample.pdf']
  return (
    <>
      <PageHead title="Verification (KYC)" sub="Use dummy information only. Do not enter a real CNIC or upload real documents." />
      <Card className="mb-5"><div className="flex flex-wrap items-center gap-3"><span className="text-sm text-muted">Status</span><Badge v={me!.kyc} />
        {rec?.status === 'verified' && <span className="text-sm text-muted">Approved {dt(rec.created)} by {rec.reviewedBy}. Higher wallet limits are active.</span>}
        {rec?.status === 'under_review' && <span className="text-sm text-muted">Submitted {dt(rec.created)}. A compliance officer will review it.</span>}
        {rec?.status === 'rejected' && <span className="text-sm text-bad">Rejected: {rec.reason}. Fix the details below and resubmit.</span>}
        {me!.kyc === 'not_submitted' && <span className="text-sm text-muted">Not submitted yet. Unverified accounts have lower limits.</span>}</div></Card>
      {showForm ? (
        <Card className="max-w-2xl">
          <form onSubmit={e => { e.preventDefault(); const r = act(d => submitKyc(d, me!.id, f)); if (r.ok) setEdit(false) }}>
            <div className="grid sm:grid-cols-2 gap-x-3"><Field label="Full name (as on CNIC)"><input className="input" value={f.fullName} onChange={e => set('fullName', e.target.value)} /></Field>
              <Field label="CNIC (dummy)" hint="Format 12345-1234567-1"><input className="input" placeholder="35202-0000000-0" value={f.cnic} onChange={e => set('cnic', e.target.value)} /></Field></div>
            {me!.role === 'merchant' && <div className="grid sm:grid-cols-2 gap-x-3"><Field label="Business name"><input className="input" value={f.business} onChange={e => set('business', e.target.value)} /></Field><Field label="Registration / NTN number (dummy)"><input className="input" value={f.regNo} onChange={e => set('regNo', e.target.value)} /></Field></div>}
            <Field label="Address"><textarea className="input" rows={2} value={f.address} onChange={e => set('address', e.target.value)} /></Field>
            <div className="label">Sample documents (simulated upload)</div>
            <div className="grid sm:grid-cols-2 gap-2 mb-4">{sample.map(s => { const on = f.docs.includes(s); return <button type="button" key={s} aria-pressed={on} onClick={() => set('docs', on ? f.docs.filter((x: string) => x !== s) : [...f.docs, s])} className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm text-left ${on ? 'border-teal bg-teal-50' : 'border-line bg-white'}`}><FileUp size={15} className="text-teal" />{s}</button> })}</div>
            <button className="btn-primary">Submit for review</button>
          </form>
        </Card>
      ) : rec && (
        <Card className="max-w-2xl"><h2 className="mb-3">Your submission</h2>
          <dl className="text-sm divide-y divide-line">{[['Name', rec.fullName], ['CNIC', rec.cnic], ...(rec.business ? [['Business', rec.business], ['Registration', rec.regNo]] : []), ['Address', rec.address], ['Documents', rec.docs.join(', ')]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
          <button className="btn-ghost mt-4" onClick={() => { setF({ ...rec }); setEdit(true) }}>Update and resubmit</button></Card>)}
    </>
  )
}
