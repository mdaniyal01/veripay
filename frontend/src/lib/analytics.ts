import type { DB } from './types'
import { DAY } from './utils'

const COUNTED = ['transfer', 'invoice', 'order']
export function series(db: DB, uid: string | null, range: 'Weekly' | 'Monthly' | 'Yearly') {
  const now = new Date(); const out: { label: string; start: number; end: number; received: number; sent: number }[] = []
  if (range === 'Weekly') for (let i = 6; i >= 0; i--) { const s = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i); out.push({ label: s.toLocaleDateString('en-GB', { weekday: 'short' }), start: +s, end: +s + DAY, received: 0, sent: 0 }) }
  else if (range === 'Monthly') for (let i = 5; i >= 0; i--) { const s = new Date(now.getFullYear(), now.getMonth() - i, 1), e = new Date(now.getFullYear(), now.getMonth() - i + 1, 1); out.push({ label: s.toLocaleDateString('en-GB', { month: 'short' }), start: +s, end: +e, received: 0, sent: 0 }) }
  else for (let i = 2; i >= 0; i--) { const y = now.getFullYear() - i; out.push({ label: String(y), start: +new Date(y, 0, 1), end: +new Date(y + 1, 0, 1), received: 0, sent: 0 }) }
  db.txs.forEach(t => {
    if (t.status !== 'completed' || !COUNTED.includes(t.type)) return
    const b = out.find(o => t.created >= o.start && t.created < o.end); if (!b) return
    if (uid === null) b.received += t.amount
    else { if (t.to === uid) b.received += t.amount; if (t.from === uid) b.sent += t.amount }
  })
  return out
}
export function statusDist(db: DB, uid: string | null) {
  const m: Record<string, number> = {}
  db.txs.filter(t => uid === null || t.from === uid || t.to === uid).forEach(t => { m[t.status] = (m[t.status] || 0) + 1 })
  return Object.entries(m).map(([name, value]) => ({ name, value }))
}
export const mine = (db: DB, uid: string) => db.txs.filter(t => t.from === uid || t.to === uid)
export const COLORS = ['#087F8C', '#0B1F3A', '#B7791F', '#C0392B', '#667085']
