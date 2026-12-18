export const uid = (p = '') => p + Math.random().toString(36).slice(2, 9)
export const fmt = (n: number) => 'PKR ' + Math.round(n || 0).toLocaleString('en-PK')
export const fmtShort = (n: number) =>
  n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(Math.round(n))
export const dt = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
export const dtt = (t: number) => new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
export const ref = (p = 'VP') => `${p}-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
export const DAY = 86400000

export function download(name: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime + ';charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function toCSV(rows: Record<string, any>[]) {
  if (!rows.length) return ''
  const keys = Object.keys(rows[0])
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return [keys.join(','), ...rows.map(r => keys.map(k => esc(r[k])).join(','))].join('\n')
}
export function downloadCSV(name: string, rows: Record<string, any>[]) { download(name, toCSV(rows), 'text/csv') }

export const monthKey = (t: number) => new Date(t).toLocaleDateString('en-GB', { month: 'short' })
export function lastMonths(n: number) {
  const out: { key: string; start: number; end: number }[] = []
  const d = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const s = new Date(d.getFullYear(), d.getMonth() - i, 1)
    const e = new Date(d.getFullYear(), d.getMonth() - i + 1, 1)
    out.push({ key: s.toLocaleDateString('en-GB', { month: 'short' }), start: +s, end: +e })
  }
  return out
}
export const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin', compliance: 'Compliance Officer', cro: 'Chief Risk Officer',
  merchant: 'Merchant', buyer: 'Buyer', support: 'Support Staff'
}
