import { ReactNode, useEffect, useMemo, useState } from 'react'
import { X, ChevronUp, ChevronDown, Search, CheckCircle2, AlertCircle, Inbox } from 'lucide-react'
import { useStore } from '../lib/store'

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
      <div><h1>{title}</h1>{sub && <p className="text-sm text-muted mt-0.5 max-w-2xl">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
export const Card = ({ children, className = '', pad = true }: { children: ReactNode; className?: string; pad?: boolean }) => (
  <div className={`card ${pad ? 'p-4 sm:p-5' : ''} ${className}`}>{children}</div>
)
export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: string; tone?: 'bad' | 'ok' | 'warn' }) {
  const c = tone === 'bad' ? 'text-bad' : tone === 'ok' ? 'text-ok' : tone === 'warn' ? 'text-warn' : 'text-navy'
  return (
    <div className="card p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-xl font-semibold mt-1 ${c}`}>{value}</div>
      {hint && <div className="text-xs text-muted mt-1">{hint}</div>}
    </div>
  )
}
const TONES: Record<string, string> = {
  green: 'bg-emerald-50 text-ok border-emerald-200', red: 'bg-red-50 text-bad border-red-200',
  amber: 'bg-amber-50 text-warn border-amber-200', blue: 'bg-teal-50 text-teal-600 border-teal-100', grey: 'bg-slate-100 text-slate-600 border-slate-200'
}
const MAP: Record<string, string> = {
  completed: 'green', paid: 'green', settled: 'green', verified: 'green', delivered: 'green', approved: 'green', resolved: 'green', active: 'green', effective: 'green', pass: 'green', closed: 'grey', done: 'green', completed_: 'green', scheduled: 'blue',
  pending: 'amber', processing: 'amber', sent: 'blue', under_review: 'amber', reviewing: 'amber', placed: 'blue', confirmed: 'blue', shipped: 'blue', open: 'amber', investigating: 'amber', contained: 'blue', reported: 'amber', medium: 'amber', moderate: 'amber', draft: 'grey', not_submitted: 'grey', 'not tested': 'grey', accepted: 'grey', mitigating: 'blue',
  failed: 'red', rejected: 'red', cancelled: 'red', declined: 'red', suspended: 'red', high: 'red', escalated: 'red', fail: 'red', overdue: 'red', 'partially effective': 'amber', 'pass with findings': 'amber', low: 'green'
}
export function Badge({ v, tone }: { v: string; tone?: string }) {
  const t = tone || MAP[String(v).toLowerCase()] || 'grey'
  return <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[t]}`}>{String(v).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())}</span>
}
export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted"><Inbox size={26} className="text-slate-300" />{text}{action}</div>
}
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-navy/50 p-0 sm:p-4" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`pop bg-white w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'} max-h-[92vh] overflow-auto rounded-t-xl sm:rounded-xl shadow-xl`}>
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line sticky top-0 bg-white z-10">
          <h2>{title}</h2><button aria-label="Close" onClick={onClose} className="p-1 rounded hover:bg-canvas"><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}
export function Confirm({ title, text, confirm = 'Confirm', danger, onYes, onClose }: { title: string; text: string; confirm?: string; danger?: boolean; onYes: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm text-muted mb-5">{text}</p>
      <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Cancel</button><button className={danger ? 'btn-danger' : 'btn-primary'} onClick={() => { onYes(); onClose() }}>{confirm}</button></div>
    </Modal>
  )
}
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="block mb-3"><span className="label">{label}</span>{children}{hint && <span className="block text-xs text-muted mt-1">{hint}</span>}</label>
}
export function Tabs({ tabs, value, onChange }: { tabs: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line mb-4">
      {tabs.map(t => (
        <button key={t} role="tab" aria-selected={t === value} onClick={() => onChange(t)}
          className={`px-3.5 py-2 text-sm whitespace-nowrap border-b-2 -mb-px ${t === value ? 'border-teal text-teal font-medium' : 'border-transparent text-muted hover:text-ink'}`}>{t}</button>
      ))}
    </div>
  )
}
export function Toasts() {
  const { toasts, dismiss } = useStore()
  return (
    <div className="fixed z-[60] bottom-4 right-4 left-4 sm:left-auto flex flex-col gap-2 sm:w-96" aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} className={`pop flex items-start gap-2 rounded-lg border px-3.5 py-3 text-sm shadow-lg bg-white ${t.kind === 'ok' ? 'border-emerald-200' : 'border-red-200'}`}>
          {t.kind === 'ok' ? <CheckCircle2 size={18} className="text-ok shrink-0 mt-0.5" /> : <AlertCircle size={18} className="text-bad shrink-0 mt-0.5" />}
          <span className="flex-1">{t.text}</span>
          <button aria-label="Dismiss" onClick={() => dismiss(t.id)}><X size={14} className="text-muted" /></button>
        </div>
      ))}
    </div>
  )
}

export interface Col<T> { key: string; label: string; render?: (r: T) => ReactNode; sort?: (r: T) => any; text?: (r: T) => string; right?: boolean }
export function DataTable<T extends Record<string, any>>({ rows, cols, pageSize = 8, searchable = true, filters, empty = 'Nothing here yet.', onRow, toolbar }: {
  rows: T[]; cols: Col<T>[]; pageSize?: number; searchable?: boolean; empty?: string; onRow?: (r: T) => void; toolbar?: ReactNode
  filters?: { label: string; options: string[]; get: (r: T) => string }[]
}) {
  const [q, setQ] = useState(''); const [sort, setSort] = useState<{ k: string; dir: 1 | -1 } | null>(null)
  const [page, setPage] = useState(0); const [fv, setFv] = useState<Record<string, string>>({})
  const data = useMemo(() => {
    let r = rows
    if (q) { const s = q.toLowerCase(); r = r.filter(x => cols.some(c => (c.text ? c.text(x) : String(x[c.key] ?? '')).toLowerCase().includes(s))) }
    filters?.forEach(f => { const v = fv[f.label]; if (v && v !== 'All') r = r.filter(x => f.get(x) === v) })
    if (sort) { const c = cols.find(c => c.key === sort.k)!; const g = c.sort || ((x: T) => x[c.key]); r = [...r].sort((a, b) => (g(a) > g(b) ? 1 : g(a) < g(b) ? -1 : 0) * sort.dir) }
    return r
  }, [rows, q, sort, fv])
  useEffect(() => setPage(0), [q, fv, rows.length])
  const pages = Math.max(1, Math.ceil(data.length / pageSize)); const cur = Math.min(page, pages - 1)
  const view = data.slice(cur * pageSize, cur * pageSize + pageSize)
  return (
    <div className="card overflow-hidden">
      {(searchable || filters || toolbar) && (
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-line">
          {searchable && <div className="relative flex-1 min-w-[180px] max-w-xs"><Search size={15} className="absolute left-2.5 top-2.5 text-muted" /><input aria-label="Search" className="input pl-8" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} /></div>}
          {filters?.map(f => (
            <select key={f.label} aria-label={f.label} className="input w-auto" value={fv[f.label] || 'All'} onChange={e => setFv({ ...fv, [f.label]: e.target.value })}>
              {['All', ...f.options].map(o => <option key={o} value={o}>{o === 'All' ? f.label + ': all' : o}</option>)}
            </select>
          ))}
          <div className="ml-auto flex gap-2">{toolbar}</div>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead><tr>{cols.map(c => (
            <th key={c.key} className={`th ${c.right ? 'text-right' : ''}`} aria-sort={sort?.k === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
              <button className="inline-flex items-center gap-1" onClick={() => setSort(s => s?.k === c.key ? (s.dir === 1 ? { k: c.key, dir: -1 } : null) : { k: c.key, dir: 1 })}>
                {c.label}{sort?.k === c.key && (sort.dir === 1 ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}
              </button></th>))}</tr></thead>
          <tbody>
            {view.map((r, i) => (
              <tr key={r.id ?? i} className={onRow ? 'cursor-pointer hover:bg-canvas' : ''} onClick={() => onRow?.(r)}>
                {cols.map(c => <td key={c.key} className={`td ${c.right ? 'text-right' : ''}`}>{c.render ? c.render(r) : String(r[c.key] ?? '')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!view.length && <Empty text={q || Object.keys(fv).length ? 'No results match your search or filters.' : empty} />}
      </div>
      {data.length > pageSize && (
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-line text-xs text-muted">
          <span>{cur * pageSize + 1}–{Math.min(data.length, (cur + 1) * pageSize)} of {data.length}</span>
          <div className="flex gap-1.5"><button className="btn-ghost btn-sm" disabled={cur === 0} onClick={() => setPage(cur - 1)}>Previous</button><button className="btn-ghost btn-sm" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Next</button></div>
        </div>
      )}
    </div>
  )
}
export const DemoBanner = () => (
  <div className="bg-navy text-white text-[11px] sm:text-xs text-center py-1.5 px-3 tracking-wide">DEMO ENVIRONMENT – NO REAL MONEY OR FINANCIAL TRANSACTIONS</div>
)
export const Logo = ({ light }: { light?: boolean }) => (
  <div className="flex items-center gap-2">
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="7" fill={light ? '#fff' : '#0B1F3A'} /><path d="M8 10l8 13 8-13" stroke="#08B8C8" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
    <div className="leading-tight"><div className={`font-semibold text-[15px] ${light ? 'text-white' : 'text-navy'}`}>VeriPay</div><div className={`text-[10px] ${light ? 'text-white/60' : 'text-muted'}`}>EMI · university demo</div></div>
  </div>
)
