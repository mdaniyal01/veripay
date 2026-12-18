import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useStore } from '../lib/store'
import { Badge, Card, Confirm, DataTable, Field, Modal, PageHead, Stat } from '../components/ui'
import { deleteProduct, saveProduct } from '../lib/ops'
import { fmt } from '../lib/utils'
import { CATEGORIES } from '../lib/seed'
import { Thumb } from './Marketplace'

export default function MyStore() {
  const { me, db, act } = useStore(); const [sp, setSp] = useSearchParams(); const [edit, setEdit] = useState<any>(null); const [del, setDel] = useState<any>(null)
  useEffect(() => { if (sp.get('new')) { setEdit({}); setSp({}, { replace: true }) } }, [])
  const mineP = db.products.filter(p => p.seller === me!.id)
  const orders = db.orders.filter(o => o.seller === me!.id)
  const byProduct = mineP.map(p => ({ name: p.name.slice(0, 14) + '…', sales: orders.filter(o => o.status !== 'cancelled').reduce((a, o) => a + o.items.filter((i: any) => i.pid === p.id).reduce((s: number, i: any) => s + i.qty * i.price, 0), 0) }))
  return (
    <>
      <PageHead title={me!.business || 'My store'} sub="Products buyers see in the marketplace." actions={<button className="btn-primary" onClick={() => setEdit({})}><Plus size={15} />Add product</button>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5"><Stat label="Products" value={mineP.length} /><Stat label="Low stock (<20)" value={mineP.filter(p => p.stock < 20).length} tone={mineP.some(p => p.stock < 20) ? 'warn' : undefined} /><Stat label="Orders" value={orders.length} /><Stat label="Sales" value={fmt(orders.filter(o => o.status !== 'cancelled').reduce((a, o) => a + o.total, 0))} /></div>
      <DataTable rows={mineP} empty="You have no products yet. Add your first product." cols={[
        { key: 'name', label: 'Product', render: p => <div className="flex items-center gap-3"><div className="w-12 h-10 overflow-hidden rounded"><Thumb p={p} /></div><span>{p.name}</span></div>, text: p => p.name },
        { key: 'category', label: 'Category' }, { key: 'price', label: 'Price', right: true, render: p => fmt(p.price) }, { key: 'stock', label: 'Stock', right: true, render: p => p.stock < 20 ? <span className="text-warn font-medium">{p.stock}</span> : p.stock },
        { key: 'status', label: 'Status', render: p => <Badge v={p.status} /> },
        { key: 'act', label: '', render: p => <div className="flex gap-1.5 justify-end"><button aria-label="Edit" className="btn-ghost btn-sm" onClick={() => setEdit(p)}><Pencil size={13} /></button><button aria-label="Delete" className="btn-ghost btn-sm text-bad" onClick={() => setDel(p)}><Trash2 size={13} /></button></div> }]} />
      {byProduct.length > 0 && <Card className="mt-5"><h2 className="mb-3">Sales by product</h2><div className="h-56"><ResponsiveContainer><BarChart data={byProduct} margin={{ left: -10 }}><CartesianGrid stroke="#E4E9F0" vertical={false} /><XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} /><YAxis fontSize={12} tickLine={false} axisLine={false} /><Tooltip formatter={(v: any) => fmt(v)} /><Bar dataKey="sales" fill="#087F8C" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>}
      {edit && <ProductForm p={edit} onClose={() => setEdit(null)} />}
      {del && <Confirm title="Delete product" danger text={`Delete “${del.name}”? It will disappear from the marketplace and from buyers' carts.`} confirm="Delete" onYes={() => act(d => deleteProduct(d, del.id, me!.name))} onClose={() => setDel(null)} />}
    </>
  )
}
function ProductForm({ p, onClose }: any) {
  const { me, act, toast } = useStore()
  const [f, setF] = useState<any>({ id: p.id, name: p.name || '', category: p.category || CATEGORIES[0], price: p.price ?? '', stock: p.stock ?? '', desc: p.desc || '', image: p.image || '' })
  const onFile = (file?: File) => {
    if (!file) return; if (file.size > 400_000) return toast('Image is over 400 KB. Choose a smaller one.', 'err')
    const r = new FileReader(); r.onload = () => setF({ ...f, image: r.result }); r.readAsDataURL(file)
  }
  return (
    <Modal title={p.id ? 'Edit product' : 'Add product'} onClose={onClose} wide>
      <form onSubmit={e => { e.preventDefault(); const r = act(d => saveProduct(d, me!.id, f)); if (r.ok) onClose() }}>
        <Field label="Product name"><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid sm:grid-cols-3 gap-x-3"><Field label="Category"><select className="input" value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Price (PKR)"><input className="input" type="number" min="1" value={f.price} onChange={e => setF({ ...f, price: e.target.value })} /></Field>
          <Field label="Stock quantity"><input className="input" type="number" min="0" value={f.stock} onChange={e => setF({ ...f, stock: e.target.value })} /></Field></div>
        <Field label="Description"><textarea className="input" rows={3} value={f.desc} onChange={e => setF({ ...f, desc: e.target.value })} /></Field>
        <Field label="Product image (optional, under 400 KB)"><input type="file" accept="image/*" className="text-sm" onChange={e => onFile(e.target.files?.[0])} /></Field>
        {f.image && <img src={f.image} alt="Preview" className="h-24 rounded mb-3" />}
        <button className="btn-primary w-full">{p.id ? 'Save changes' : 'Add product'}</button>
      </form>
    </Modal>
  )
}
