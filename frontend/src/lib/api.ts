import type { Role, User } from './types'

/** Backend base URL, e.g. https://veripay-api.vercel.app/api . When empty the app runs in local demo mode. */
export const API = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '')
export const apiMode = !!API

const TK = 'veripay_token'
export const getToken = () => localStorage.getItem(TK)
export const setToken = (t: string | null) => (t ? localStorage.setItem(TK, t) : localStorage.removeItem(TK))

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

async function req(method: string, path: string, body?: unknown) {
  const token = getToken()
  let res: Response
  try {
    res = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and the API address.', 0)
  }
  let data: any = null
  try { data = await res.json() } catch { /* empty body */ }
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status}).`, res.status)
  return data
}
export const api = {
  get: (p: string) => req('GET', p),
  post: (p: string, b: unknown = {}) => req('POST', p, b),
  put: (p: string, b: unknown = {}) => req('PUT', p, b),
  del: (p: string) => req('DELETE', p)
}

/* ---------- mapping server documents to the shapes the UI already uses ---------- */
const id = (x: any): string | null => (x ? String(x._id || x.id || x) : null)
const ms = (d: any) => (d ? new Date(d).getTime() : 0)

export const mapUser = (u: any, full = false): User => ({
  id: id(u)!, name: u.name || '', email: u.email || '', password: '', role: (u.role || (u.business ? 'merchant' : 'buyer')) as Role,
  business: u.business || undefined, city: u.city, phone: u.phone, balance: full ? u.balance || 0 : 0,
  status: u.status || 'active', kyc: u.kyc || 'not_submitted', twoFA: !!u.twoFA, emailVerified: true, created: ms(u.createdAt)
})
const tx = (t: any) => ({ id: id(t), ref: t.ref, type: t.type, from: id(t.from), to: id(t.to), amount: t.amount, status: t.status, note: t.note || '', risk: t.risk || 0, flagged: !!t.flagged, created: ms(t.createdAt) })
const inv = (i: any) => ({ id: id(i), number: i.number, from: id(i.from), to: id(i.to), items: (i.items || []).map((x: any) => ({ name: x.name, qty: x.qty, price: x.price })), total: i.total, status: i.status, created: ms(i.createdAt), due: ms(i.due), note: i.note || '', txId: id(i.tx) })
const rq = (r: any) => ({ id: id(r), code: r.code, from: id(r.from), to: id(r.to), amount: r.amount, note: r.note || '', status: r.status, created: ms(r.createdAt) })
const st = (s: any) => ({ id: id(s), ref: s.ref, merchant: id(s.merchant), amount: s.amount, bank: s.bank, status: s.status, created: ms(s.createdAt) })

/** Fetch everything the connected screens need in one go. */
export async function loadAll() {
  const { user } = await api.get('/auth/me')
  const pay = user.role === 'merchant' || user.role === 'buyer'
  // A 403 for a role that does not own a resource is normal: treat it as empty. A 401 must bubble up.
  const soft = (p: string) => api.get(p).catch((e: ApiError) => (e.status === 401 ? Promise.reject(e) : []))
  const [dir, txs, invs, reqs, sets] = await Promise.all([
    soft('/users/directory'), soft('/transactions'),
    pay ? soft('/invoices') : [], pay ? soft('/requests') : [],
    user.role === 'merchant' || user.role === 'super_admin' ? soft('/settlements') : []
  ])
  const users = new Map<string, User>()
  ;(dir as any[]).forEach(u => users.set(id(u)!, mapUser(u)))
  // people who appear only inside populated references (e.g. staff viewing all transactions)
  const seen = (x: any) => { if (x && typeof x === 'object' && x._id && !users.has(String(x._id))) users.set(String(x._id), mapUser(x)) }
  ;(txs as any[]).forEach(t => { seen(t.from); seen(t.to) })
  ;(invs as any[]).forEach(i => { seen(i.from); seen(i.to) })
  ;(reqs as any[]).forEach(r => { seen(r.from); seen(r.to) })
  ;(sets as any[]).forEach(s => seen(s.merchant))
  const me = mapUser(user, true)
  users.set(me.id, me)
  return { me, users: [...users.values()], txs: (txs as any[]).map(tx), invoices: (invs as any[]).map(inv), requests: (reqs as any[]).map(rq), settlements: (sets as any[]).map(st) }
}
