import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Ban, Flag, Package, Paperclip, Send } from 'lucide-react'
import { useStore } from '../lib/store'
import { Empty, Field, Modal, PageHead } from '../components/ui'
import { sendMessage, startConvo, uname, unread } from '../lib/ops'
import { dtt, fmt } from '../lib/utils'

export default function Messages() {
  const { me, db, act } = useStore(); const [sp] = useSearchParams()
  const convos = db.convos.filter(c => c.members.includes(me!.id)).sort((a, b) => (b.messages.at(-1)?.at || 0) - (a.messages.at(-1)?.at || 0))
  const [id, setId] = useState<string>(sp.get('c') || convos[0]?.id || ''); const [text, setText] = useState(''); const [att, setAtt] = useState<any>(null)
  const [rep, setRep] = useState(false); const [reason, setReason] = useState(''); const [pick, setPick] = useState(false); const [list, setList] = useState(false)
  const c = convos.find(x => x.id === id); const end = useRef<HTMLDivElement>(null)
  useEffect(() => { if (c && unread(c, me!.id)) act(d => { const x = d.convos.find(k => k.id === c.id)!; x.read[me!.id] = Date.now(); return { ok: true } }, { silent: true }) }, [id, c?.messages.length])
  useEffect(() => { end.current?.scrollIntoView() }, [id, c?.messages.length])
  const other = c && c.members.find((m: string) => m !== me!.id)
  const sellers = db.users.filter(u => u.id !== me!.id && ['merchant', 'buyer'].includes(u.role) && !convos.some(k => k.members.includes(u.id)))
  const myProducts = db.products.filter(p => p.seller === me!.id || p.seller === other)
  const myOrders = db.orders.filter(o => o.buyer === me!.id || o.seller === me!.id)
  return (
    <>
      <PageHead title="Messages" sub="Talk to buyers and sellers. Share products and orders in the thread." actions={<button className="btn-ghost" onClick={() => setList(true)}>New conversation</button>} />
      <div className="card grid md:grid-cols-[260px_1fr] h-[calc(100vh-14rem)] min-h-[420px] overflow-hidden">
        <div className={`border-r border-line overflow-auto ${c ? 'hidden md:block' : ''}`}>
          {convos.map(k => { const o = k.members.find((m: string) => m !== me!.id); const u = unread(k, me!.id); return (
            <button key={k.id} onClick={() => setId(k.id)} className={`w-full text-left px-4 py-3 border-b border-line ${k.id === id ? 'bg-teal-50' : 'hover:bg-canvas'}`}>
              <div className="flex justify-between"><span className="text-sm font-medium text-navy">{uname(db, o)}</span>{u > 0 && <span className="text-[10px] bg-teal text-white rounded-full px-1.5 grid place-items-center">{u}</span>}</div>
              <div className="text-xs text-muted truncate">{k.messages.at(-1)?.text || 'No messages yet'}</div></button>) })}
          {!convos.length && <Empty text="No conversations yet." />}
        </div>
        {c ? (
          <div className="flex flex-col min-h-0">
            <div className="flex items-center justify-between px-4 py-3 border-b border-line">
              <div><button className="md:hidden text-xs text-teal mr-2" onClick={() => setId('')}>‹ Back</button><span className="font-medium text-navy">{uname(db, other)}</span></div>
              <div className="flex gap-1"><button className="btn-ghost btn-sm" onClick={() => setRep(true)}><Flag size={13} />Report</button><button className="btn-ghost btn-sm" onClick={() => act(d => { const x = d.convos.find(k => k.id === c.id)!; x.blockedBy = x.blockedBy.length ? [] : [me!.id]; return { ok: true, msg: x.blockedBy.length ? 'User blocked.' : 'User unblocked.' } })}><Ban size={13} />{c.blockedBy.length ? 'Unblock' : 'Block'}</button></div>
            </div>
            <div className="flex-1 overflow-auto p-4 space-y-2.5 bg-canvas">
              {c.messages.map((m: any) => { const mine = m.from === me!.id; const prod = m.att?.type === 'product' && db.products.find(p => p.id === m.att.id); const ord = m.att?.type === 'order' && db.orders.find(o => o.id === m.att.id); return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : ''}`}><div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${mine ? 'bg-navy text-white' : 'bg-white border border-line'}`}>
                  {m.text}
                  {prod && <div className="mt-1.5 rounded bg-white/15 border border-current/20 px-2 py-1.5 text-xs flex items-center gap-1.5"><Package size={13} />{prod.name} · {fmt(prod.price)}</div>}
                  {ord && <div className="mt-1.5 rounded bg-white/15 border border-current/20 px-2 py-1.5 text-xs">Order {ord.number} · {fmt(ord.total)} · {ord.status}</div>}
                  <div className={`text-[10px] mt-1 ${mine ? 'text-white/60' : 'text-muted'}`}>{dtt(m.at)}</div></div></div>) })}
              <div ref={end} />
            </div>
            {c.blockedBy.length ? <div className="p-3 text-sm text-center text-muted border-t border-line">Messaging is blocked in this conversation.</div> : (
              <form className="p-3 border-t border-line" onSubmit={e => { e.preventDefault(); const r = act(d => sendMessage(d, c.id, me!.id, text, att), { silent: true }); if (r.ok) { setText(''); setAtt(null) } }}>
                {att && <div className="text-xs bg-teal-50 text-teal-600 rounded px-2 py-1 mb-2 flex justify-between">Attached: {att.label}<button type="button" onClick={() => setAtt(null)}>Remove</button></div>}
                <div className="flex gap-2 items-center"><button type="button" aria-label="Attach product or order" className="btn-ghost px-2.5" onClick={() => setPick(true)}><Paperclip size={16} /></button>
                  <input aria-label="Message" className="input" placeholder="Write a message" value={text} onChange={e => setText(e.target.value)} /><button className="btn-primary px-3" aria-label="Send"><Send size={16} /></button></div>
              </form>)}
          </div>
        ) : <div className="hidden md:grid place-items-center text-sm text-muted">Select a conversation</div>}
      </div>
      {rep && c && <Modal title="Report this conversation" onClose={() => setRep(false)}><form onSubmit={e => { e.preventDefault(); if (!reason.trim()) return; act(d => { d.convos.find(k => k.id === c.id)!.reports.push({ by: me!.id, reason, at: Date.now(), status: 'open' }); return { ok: true, msg: 'Report sent to moderators.' } }); setRep(false); setReason('') }}><Field label="What is wrong?"><textarea className="input" rows={3} value={reason} onChange={e => setReason(e.target.value)} required /></Field><button className="btn-primary w-full">Send report</button></form></Modal>}
      {pick && <Modal title="Share in chat" onClose={() => setPick(false)}><div className="label">Products</div>{myProducts.map(p => <button key={p.id} className="block w-full text-left text-sm px-3 py-2 rounded hover:bg-canvas" onClick={() => { setAtt({ type: 'product', id: p.id, label: p.name }); setPick(false) }}>{p.name}</button>)}<div className="label mt-3">Orders</div>{myOrders.map(o => <button key={o.id} className="block w-full text-left text-sm px-3 py-2 rounded hover:bg-canvas" onClick={() => { setAtt({ type: 'order', id: o.id, label: o.number }); setPick(false) }}>{o.number} · {fmt(o.total)}</button>)}{!myOrders.length && <p className="text-sm text-muted">No orders to share yet.</p>}</Modal>}
      {list && <Modal title="Start a conversation" onClose={() => setList(false)}>{sellers.map(u => <button key={u.id} className="block w-full text-left text-sm px-3 py-2 rounded hover:bg-canvas" onClick={() => { let cid = ''; act(d => { const r = startConvo(d, me!.id, u.id); if (r.ok) cid = r.data.id; return r }, { silent: true }); setId(cid); setList(false) }}>{u.business || u.name}</button>)}{!sellers.length && <p className="text-sm text-muted">You already have a conversation with everyone.</p>}</Modal>}
    </>
  )
}
