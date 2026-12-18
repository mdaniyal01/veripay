import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { MessageSquare, Minus, Package, Plus, Search, ShoppingCart, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { Badge, Card, Empty, Field, PageHead } from '../components/ui'
import { addToCart, checkout, setCartQty, startConvo, uname } from '../lib/ops'
import { fmt } from '../lib/utils'
import { CATEGORIES } from '../lib/seed'

export const Thumb = ({ p, big }: { p: any; big?: boolean }) => p.image
  ? <img src={p.image} alt={p.name} className={`${big ? 'h-64' : 'h-36'} w-full object-cover`} />
  : <div className={`${big ? 'h-64' : 'h-36'} w-full bg-navy-100 grid place-items-center text-navy-600`}><Package size={big ? 48 : 32} /></div>

export default function Marketplace() {
  const { db, me, act } = useStore(); const [q, setQ] = useState(''); const [cat, setCat] = useState('All'); const [sort, setSort] = useState('new')
  const list = useMemo(() => {
    let r = db.products.filter(p => p.status === 'active' && (cat === 'All' || p.category === cat) && (`${p.name} ${p.desc} ${uname(db, p.seller)}`).toLowerCase().includes(q.toLowerCase()))
    if (sort === 'low') r = [...r].sort((a, b) => a.price - b.price); if (sort === 'high') r = [...r].sort((a, b) => b.price - a.price); return r
  }, [db.products, q, cat, sort])
  return (
    <>
      <PageHead title="Marketplace" sub="Wholesale goods from verified demo businesses. Orders are paid from your demo wallet." />
      <div className="flex flex-wrap gap-2 mb-5">
        <div className="relative flex-1 min-w-[200px]"><Search size={15} className="absolute left-2.5 top-2.5 text-muted" /><input aria-label="Search products" className="input pl-8" placeholder="Search products or sellers" value={q} onChange={e => setQ(e.target.value)} /></div>
        <select aria-label="Category" className="input w-auto" value={cat} onChange={e => setCat(e.target.value)}>{['All', ...CATEGORIES].map(c => <option key={c}>{c}</option>)}</select>
        <select aria-label="Sort" className="input w-auto" value={sort} onChange={e => setSort(e.target.value)}><option value="new">Newest</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select>
      </div>
      {!list.length ? <Empty text="No products match your search." /> : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {list.map(p => (
            <div key={p.id} className="card overflow-hidden flex flex-col">
              <Link to={`/product/${p.id}`}><Thumb p={p} /></Link>
              <div className="p-3.5 flex-1 flex flex-col">
                <div className="text-xs text-muted">{p.category}</div>
                <Link to={`/product/${p.id}`} className="font-medium text-navy text-sm leading-snug mt-0.5 hover:text-teal">{p.name}</Link>
                <div className="text-xs text-muted mt-1">{uname(db, p.seller)}</div>
                <div className="mt-auto pt-3 flex items-center justify-between"><span className="font-semibold text-navy">{fmt(p.price)}</span>
                  {p.seller !== me!.id && <button className="btn-primary btn-sm" disabled={p.stock < 1} onClick={() => act(d => addToCart(d, me!.id, p.id))}>{p.stock < 1 ? 'Sold out' : 'Add to cart'}</button>}</div>
              </div>
            </div>))}
        </div>)}
    </>
  )
}

export function ProductPage() {
  const { id } = useParams(); const { db, me, act } = useStore(); const nav = useNavigate(); const [qty, setQty] = useState(1)
  const p = db.products.find(x => x.id === id)
  if (!p) return <Empty text="This product is no longer available." action={<Link className="btn-primary" to="/marketplace">Back to marketplace</Link>} />
  const own = p.seller === me!.id
  return (
    <>
      <Link to="/marketplace" className="text-sm text-teal">← Marketplace</Link>
      <div className="grid md:grid-cols-2 gap-6 mt-3">
        <div className="card overflow-hidden"><Thumb p={p} big /></div>
        <div>
          <Badge v={p.category} tone="blue" /><h1 className="text-2xl mt-2">{p.name}</h1>
          <div className="text-sm text-muted mt-1">Sold by {uname(db, p.seller)}{db.users.find(u => u.id === p.seller)?.kyc === 'verified' && <span className="ml-2"><Badge v="verified" /></span>}</div>
          <div className="text-3xl font-semibold text-navy mt-4">{fmt(p.price)}</div>
          <p className="text-sm mt-4 leading-relaxed max-w-prose">{p.desc}</p>
          <div className="text-sm text-muted mt-3">{p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}</div>
          {!own && <div className="flex flex-wrap items-center gap-3 mt-5">
            <div className="flex items-center border border-line rounded-md bg-white"><button aria-label="Decrease" className="p-2" onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={14} /></button><span className="w-10 text-center text-sm">{qty}</span><button aria-label="Increase" className="p-2" onClick={() => setQty(qty + 1)}><Plus size={14} /></button></div>
            <button className="btn-primary" disabled={p.stock < 1} onClick={() => act(d => addToCart(d, me!.id, p.id, qty))}><ShoppingCart size={15} />Add to cart</button>
            <button className="btn-ghost" onClick={() => { let cid = ''; act(d => { const r = startConvo(d, me!.id, p.seller); if (r.ok) { cid = r.data.id; r.data.messages.length || r.data.messages.push({ id: 'm' + Date.now(), from: me!.id, text: `Hi, I have a question about "${p.name}".`, at: Date.now(), att: { type: 'product', id: p.id } }) } return r }, { silent: true }); if (cid) nav('/messages?c=' + cid) }}><MessageSquare size={15} />Message seller</button></div>}
        </div>
      </div>
    </>
  )
}

export function Cart() {
  const { db, me, act } = useStore(); const [addr, setAddr] = useState(me!.city ? `${me!.city}, Pakistan` : ''); const nav = useNavigate()
  const lines = (db.carts[me!.id] || []).map(l => ({ ...l, p: db.products.find(p => p.id === l.pid)! })).filter(l => l.p)
  const total = lines.reduce((a, l) => a + l.p.price * l.qty, 0)
  return (
    <>
      <PageHead title="Cart & checkout" sub="Checkout is simulated and paid from your demo wallet." />
      {!lines.length ? <Empty text="Your cart is empty." action={<Link className="btn-primary" to="/marketplace">Browse products</Link>} /> : (
        <div className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 card divide-y divide-line">
            {lines.map(l => (
              <div key={l.pid} className="p-4 flex flex-wrap items-center gap-4">
                <div className="flex-1 min-w-[180px]"><div className="font-medium text-sm text-navy">{l.p.name}</div><div className="text-xs text-muted">{uname(db, l.p.seller)} · {fmt(l.p.price)} each</div></div>
                <div className="flex items-center border border-line rounded-md"><button aria-label="Decrease" className="p-1.5" onClick={() => act(d => setCartQty(d, me!.id, l.pid, l.qty - 1), { silent: true })}><Minus size={13} /></button><span className="w-9 text-center text-sm">{l.qty}</span><button aria-label="Increase" className="p-1.5" onClick={() => act(d => setCartQty(d, me!.id, l.pid, l.qty + 1), { silent: true })}><Plus size={13} /></button></div>
                <div className="w-28 text-right font-medium">{fmt(l.p.price * l.qty)}</div>
                <button aria-label="Remove" className="text-muted hover:text-bad" onClick={() => act(d => setCartQty(d, me!.id, l.pid, 0), { silent: true })}><Trash2 size={16} /></button>
              </div>))}
          </div>
          <Card className="h-fit">
            <h2 className="mb-3">Order summary</h2>
            <div className="flex justify-between text-sm py-1"><span className="text-muted">Items</span><span>{fmt(total)}</span></div><div className="flex justify-between text-sm py-1"><span className="text-muted">Delivery</span><span>Arranged by seller</span></div>
            <div className="flex justify-between font-semibold text-navy border-t border-line mt-2 pt-3"><span>Total</span><span>{fmt(total)}</span></div>
            <div className="text-xs text-muted mt-1 mb-4">Demo wallet balance: {fmt(me!.balance)}</div>
            <Field label="Delivery address"><textarea className="input" rows={2} value={addr} onChange={e => setAddr(e.target.value)} /></Field>
            <button className="btn-primary w-full" onClick={() => { const r = act(d => checkout(d, me!.id, addr)); if (r.ok) nav('/orders') }}>Place demo order</button>
          </Card>
        </div>)}
    </>
  )
}
