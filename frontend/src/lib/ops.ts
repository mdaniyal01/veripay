import type { DB, Result, Row, User } from './types'
import { DAY, ref, uid, fmt } from './utils'

const ok = (msg?: string, data?: any): Result => ({ ok: true, msg, data })
const err = (error: string): Result => ({ ok: false, error })
export const user = (d: DB, id: string) => d.users.find(u => u.id === id)
export const uname = (d: DB, id: string) => { const u = user(d, id); return u ? (u.business || u.name) : id }

export function audit(d: DB, actor: string, action: string, detail = '') {
  d.audit.unshift({ id: uid('au'), at: Date.now(), actor, action, detail })
}
export function notify(d: DB, userId: string, text: string) {
  d.notifications.unshift({ id: uid('n'), userId, text, at: Date.now(), read: false })
}

/* ---------- limits ---------- */
export function limitsFor(d: DB, u: User) {
  const s = d.settings
  return u.kyc === 'verified'
    ? { perTx: s.perTxLimit, daily: s.dailyLimit }
    : { perTx: s.unverifiedPerTx, daily: s.unverifiedDaily }
}
export function sentToday(d: DB, uid_: string) {
  const since = Date.now() - DAY
  return d.txs.filter(t => t.from === uid_ && t.created > since && t.status !== 'failed' && ['transfer', 'invoice', 'withdraw', 'order'].includes(t.type)).reduce((a, t) => a + t.amount, 0)
}

/* ---------- AML ---------- */
function raise(d: DB, tx: Row, subject: string, type: string, severity: string, score: number, why: string) {
  if (d.alerts.some(a => a.subject === subject && a.type === type && a.status !== 'closed' && type !== 'High-value transaction')) return
  d.alerts.unshift({ id: uid('a'), txId: tx.id, subject, type, severity, score, status: 'open', created: Date.now(), notes: [], history: [{ at: Date.now(), by: 'System', action: 'Alert generated: ' + why }], str: null })
  tx.flagged = true
  audit(d, 'System', 'AML alert created', `${type} → ${uname(d, subject)}`)
}
function amlCheck(d: DB, tx: Row) {
  const s = d.settings
  if (tx.amount >= s.highValue) raise(d, tx, tx.to || tx.from, 'High-value transaction', 'high', Math.max(tx.risk, 70), `amount above ${fmt(s.highValue)}`)
  if (tx.to) {
    const since = Date.now() - DAY
    const small = d.txs.filter(t => t.to === tx.to && t.amount < s.smallTxAmount && t.created > since && ['transfer', 'invoice', 'order'].includes(t.type))
    if (small.length >= s.smallTxCount) raise(d, tx, tx.to, 'Multiple small transactions', 'medium', Math.max(tx.risk, 75), `${small.length} transfers below ${fmt(s.smallTxAmount)} in 24h`)
  }
  const a = user(d, tx.from), b = user(d, tx.to)
  if (tx.amount >= 100000 && ((a && a.kyc !== 'verified' && a.role !== 'super_admin') || (b && b.kyc !== 'verified'))) raise(d, tx, (a && a.kyc !== 'verified' ? a : b)!.id, 'Unverified party', 'medium', Math.max(tx.risk, 55), 'large payment involving a party without verified KYC')
}
function score(d: DB, t: Row) {
  let r = t.amount >= 500000 ? 65 : t.amount >= 100000 ? 38 : t.amount >= 25000 ? 20 : 8
  const a = user(d, t.from), b = user(d, t.to)
  if ((a && a.kyc !== 'verified') || (b && b.kyc !== 'verified')) r += 15
  if (t.type === 'withdraw') r += 6
  if (b && Date.now() - b.created < 14 * DAY) r += 8
  return Math.min(99, r)
}
export function addTx(d: DB, t: Partial<Row>) {
  const tx: Row = { id: uid('t'), ref: ref(), status: 'completed', note: '', created: Date.now(), flagged: false, ...t }
  tx.risk = score(d, tx)
  d.txs.unshift(tx)
  if (tx.status !== 'failed') amlCheck(d, tx)
  return tx
}

/* ---------- wallet ---------- */
export function transfer(d: DB, from: string, to: string, amount: number, note = '', type = 'transfer', extra: Row = {}): Result {
  const a = user(d, from), b = user(d, to)
  amount = Number(amount)
  if (!a || !b) return err('Recipient not found.')
  if (!(amount > 0)) return err('Enter an amount greater than zero.')
  if (from === to) return err('You cannot send money to yourself.')
  if (a.status === 'suspended') return err('Your account is suspended. Contact support.')
  if (b.status === 'suspended') return err('The recipient account is suspended and cannot receive payments.')
  const lim = limitsFor(d, a)
  if (amount > lim.perTx) return err(`Above your per-transaction limit of ${fmt(lim.perTx)}${a.kyc !== 'verified' ? '. Complete KYC to raise it.' : '.'}`)
  if (sentToday(d, from) + amount > lim.daily) return err(`This would exceed your daily limit of ${fmt(lim.daily)}.`)
  if (amount > a.balance) return err(`Insufficient demo balance. Available: ${fmt(a.balance)}.`)
  a.balance -= amount; b.balance += amount
  const tx = addTx(d, { type, from, to, amount, note, ...extra })
  notify(d, to, `${uname(d, from)} sent you ${fmt(amount)} (${tx.ref})`)
  return ok(`Payment of ${fmt(amount)} sent. Reference ${tx.ref}`, tx)
}
export function topUp(d: DB, uidv: string, amount: number, method: string): Result {
  const u = user(d, uidv)!; amount = Number(amount)
  if (!(amount > 0)) return err('Enter an amount greater than zero.')
  if (amount > limitsFor(d, u).perTx) return err('Above your per-transaction limit.')
  u.balance += amount
  const tx = addTx(d, { type: 'topup', from: null, to: uidv, amount, note: `Simulated top-up via ${method}` })
  return ok(`Added ${fmt(amount)} to your demo wallet. Reference ${tx.ref}`, tx)
}
export function withdraw(d: DB, uidv: string, amount: number, bank: string): Result {
  const u = user(d, uidv)!; amount = Number(amount)
  if (!(amount > 0)) return err('Enter an amount greater than zero.')
  if (amount > u.balance) return err(`Insufficient demo balance. Available: ${fmt(u.balance)}.`)
  if (amount > limitsFor(d, u).perTx) return err('Above your per-transaction limit.')
  u.balance -= amount
  const tx = addTx(d, { type: 'withdraw', from: uidv, to: null, amount, note: `Simulated withdrawal to ${bank}` })
  return ok(`Withdrawal of ${fmt(amount)} recorded. Reference ${tx.ref}`, tx)
}

/* ---------- invoices & requests ---------- */
export function saveInvoice(d: DB, from: string, f: Row, send: boolean): Result {
  const items = (f.items || []).filter((i: Row) => i.name && Number(i.qty) > 0 && Number(i.price) >= 0).map((i: Row) => ({ name: i.name, qty: Number(i.qty), price: Number(i.price) }))
  if (!f.to) return err('Choose the business you are invoicing.')
  if (!items.length) return err('Add at least one line item with a quantity and price.')
  if (!f.due) return err('Choose a due date.')
  const total = items.reduce((a: number, i: Row) => a + i.qty * i.price, 0)
  const inv = { id: uid('i'), number: `INV-2026-${String(d.invoices.length + 1).padStart(3, '0')}`, from, to: f.to, items, total, status: send ? 'sent' : 'draft', created: Date.now(), due: new Date(f.due).getTime(), note: f.note || '', txId: null }
  d.invoices.unshift(inv)
  if (send) notify(d, f.to, `New invoice ${inv.number} for ${fmt(total)} from ${uname(d, from)}`)
  audit(d, uname(d, from), send ? 'Invoice sent' : 'Invoice drafted', inv.number)
  return ok(send ? `Invoice ${inv.number} sent.` : `Draft ${inv.number} saved.`, inv)
}
export function sendInvoice(d: DB, id: string): Result {
  const i = d.invoices.find(x => x.id === id); if (!i) return err('Invoice not found.')
  i.status = 'sent'; notify(d, i.to, `New invoice ${i.number} for ${fmt(i.total)} from ${uname(d, i.from)}`)
  return ok(`Invoice ${i.number} sent.`)
}
export function payInvoice(d: DB, id: string, payer: string): Result {
  const i = d.invoices.find(x => x.id === id); if (!i) return err('Invoice not found.')
  if (i.status === 'paid') return err('This invoice is already paid.')
  if (i.status === 'draft' || i.status === 'cancelled') return err('This invoice cannot be paid.')
  if (i.to !== payer) return err('This invoice is addressed to another business.')
  const r = transfer(d, payer, i.from, i.total, `Payment for ${i.number}`, 'invoice', { invoiceId: i.id })
  if (!r.ok) return r
  i.status = 'paid'; i.txId = r.data.id; i.paidAt = Date.now()
  notify(d, i.from, `Invoice ${i.number} was paid. Reference ${r.data.ref}`)
  return ok(`Invoice ${i.number} paid. Reference ${r.data.ref}`, r.data)
}
export function createRequest(d: DB, from: string, f: Row): Result {
  const amount = Number(f.amount)
  if (!f.to) return err('Choose who should pay.')
  if (!(amount > 0)) return err('Enter an amount greater than zero.')
  if (f.to === from) return err('You cannot request money from yourself.')
  const r = { id: uid('r'), code: 'PR-' + Math.floor(10000 + Math.random() * 89999), from, to: f.to, amount, note: f.note || '', status: 'pending', created: Date.now() }
  d.requests.unshift(r); notify(d, f.to, `${uname(d, from)} requested ${fmt(amount)}`)
  return ok(`Payment request ${r.code} created.`, r)
}
export function payRequest(d: DB, id: string, payer: string): Result {
  const r = d.requests.find(x => x.id === id); if (!r) return err('Request not found.')
  if (r.status !== 'pending') return err('This request is no longer pending.')
  if (r.to !== payer) return err('This request is addressed to another business.')
  const t = transfer(d, payer, r.from, r.amount, r.note || `Payment request ${r.code}`, 'transfer', { requestId: r.id })
  if (!t.ok) return t
  r.status = 'paid'; r.txId = t.data.id
  notify(d, r.from, `Payment request ${r.code} was paid`)
  return ok(`Paid ${fmt(r.amount)} for ${r.code}. Reference ${t.data.ref}`, t.data)
}
export function declineRequest(d: DB, id: string): Result {
  const r = d.requests.find(x => x.id === id); if (!r || r.status !== 'pending') return err('Request is not pending.')
  r.status = 'declined'; notify(d, r.from, `Payment request ${r.code} was declined`)
  return ok('Request declined.')
}
export function cancelRequest(d: DB, id: string): Result {
  const r = d.requests.find(x => x.id === id); if (!r || r.status !== 'pending') return err('Request is not pending.')
  r.status = 'cancelled'; return ok('Request cancelled.')
}

/* ---------- refunds / disputes / settlements ---------- */
export function requestRefund(d: DB, by: string, txId: string, reason: string, amount?: number): Result {
  const t = d.txs.find(x => x.id === txId); if (!t) return err('Transaction not found.')
  if (t.from !== by) return err('Only the payer can request a refund.')
  if (!reason.trim()) return err('Give a reason for the refund.')
  if (d.refunds.some(r => r.txId === txId && r.status === 'pending')) return err('A refund request is already pending for this transaction.')
  const amt = Number(amount || t.amount); if (amt <= 0 || amt > t.amount) return err('Refund amount must be between 1 and the original amount.')
  d.refunds.unshift({ id: uid('rf'), txId, reason, amount: amt, by, against: t.to, status: 'pending', created: Date.now() })
  notify(d, t.to, `Refund requested on ${t.ref}`)
  return ok('Refund request submitted.')
}
export function resolveRefund(d: DB, id: string, approve: boolean, actor: string): Result {
  const r = d.refunds.find(x => x.id === id); if (!r || r.status !== 'pending') return err('Refund is not pending.')
  if (approve) {
    const t = transfer(d, r.against, r.by, r.amount, `Refund for ${d.txs.find(x => x.id === r.txId)?.ref}`, 'refund', { refundId: r.id })
    if (!t.ok) return t
    r.status = 'approved'; r.refundTxId = t.data.id
  } else r.status = 'rejected'
  notify(d, r.by, `Your refund request was ${r.status}`)
  audit(d, actor, `Refund ${r.status}`, r.id)
  return ok(`Refund ${r.status}.`)
}
export function raiseDispute(d: DB, by: string, txId: string, reason: string): Result {
  const t = d.txs.find(x => x.id === txId); if (!t) return err('Transaction not found.')
  if (!reason.trim()) return err('Describe what went wrong.')
  if (d.disputes.some(x => x.txId === txId && x.status !== 'resolved')) return err('A dispute is already open for this transaction.')
  d.disputes.unshift({ id: uid('d'), txId, raisedBy: by, against: t.from === by ? t.to : t.from, reason, status: 'open', resolution: '', created: Date.now(), assignee: '' })
  return ok('Dispute raised. Support will review it.')
}
export function updateDispute(d: DB, id: string, status: string, resolution: string, actor: string): Result {
  const x = d.disputes.find(y => y.id === id); if (!x) return err('Dispute not found.')
  if (status === 'resolved' && !resolution.trim()) return err('Add a resolution note before resolving.')
  x.status = status; x.resolution = resolution; x.assignee = actor
  notify(d, x.raisedBy, `Your dispute is now ${status}`); audit(d, actor, 'Dispute ' + status, id)
  return ok('Dispute updated.')
}
export function requestSettlement(d: DB, uidv: string, amount: number, bank: string): Result {
  const u = user(d, uidv)!; amount = Number(amount)
  if (!(amount > 0)) return err('Enter an amount greater than zero.')
  if (amount > u.balance) return err(`Insufficient demo balance. Available: ${fmt(u.balance)}.`)
  u.balance -= amount
  d.settlements.unshift({ id: uid('s'), merchant: uidv, amount, bank, status: 'processing', created: Date.now(), ref: 'ST-' + Math.floor(3000 + Math.random() * 6000) })
  return ok(`Settlement of ${fmt(amount)} requested.`)
}
export function markSettled(d: DB, id: string, actor: string): Result {
  const s = d.settlements.find(x => x.id === id); if (!s || s.status !== 'processing') return err('Settlement is not processing.')
  s.status = 'settled'; audit(d, actor, 'Settlement marked settled', s.ref); notify(d, s.merchant, `Settlement ${s.ref} completed`)
  return ok('Marked as settled.')
}

/* ---------- marketplace ---------- */
export function saveProduct(d: DB, seller: string, f: Row): Result {
  const price = Number(f.price), stock = Number(f.stock)
  if (!f.name?.trim()) return err('Enter a product name.')
  if (!(price > 0)) return err('Enter a price above zero.')
  if (!(stock >= 0) || !Number.isInteger(stock)) return err('Stock must be a whole number, zero or more.')
  if (!f.desc?.trim()) return err('Add a short description.')
  if (f.id) {
    const p = d.products.find(x => x.id === f.id); if (!p || p.seller !== seller) return err('Product not found.')
    Object.assign(p, { name: f.name, category: f.category, price, stock, desc: f.desc, image: f.image || '' })
    return ok('Product updated.')
  }
  d.products.unshift({ id: uid('p'), seller, name: f.name, category: f.category, price, stock, desc: f.desc, image: f.image || '', status: 'active', created: Date.now() })
  return ok('Product added to your store.')
}
export function deleteProduct(d: DB, id: string, actor: string): Result {
  const i = d.products.findIndex(p => p.id === id); if (i < 0) return err('Product not found.')
  d.products.splice(i, 1); Object.values(d.carts).forEach(c => { const k = c.findIndex(x => x.pid === id); if (k >= 0) c.splice(k, 1) })
  audit(d, actor, 'Product deleted', id); return ok('Product deleted.')
}
export function addToCart(d: DB, uidv: string, pid: string, qty = 1): Result {
  const p = d.products.find(x => x.id === pid); if (!p || p.status !== 'active') return err('Product unavailable.')
  if (p.seller === uidv) return err('You cannot buy your own product.')
  const cart = (d.carts[uidv] ||= []); const l = cart.find(x => x.pid === pid)
  const nq = (l?.qty || 0) + qty
  if (nq > p.stock) return err(`Only ${p.stock} in stock.`)
  if (l) l.qty = nq; else cart.push({ pid, qty })
  return ok('Added to cart.')
}
export function setCartQty(d: DB, uidv: string, pid: string, qty: number): Result {
  const cart = d.carts[uidv] || []; const l = cart.find(x => x.pid === pid); const p = d.products.find(x => x.id === pid)
  if (!l || !p) return err('Item not in cart.')
  if (qty <= 0) { cart.splice(cart.indexOf(l), 1); return ok('Removed from cart.') }
  if (qty > p.stock) return err(`Only ${p.stock} in stock.`)
  l.qty = qty; return ok()
}
export function checkout(d: DB, buyer: string, address: string): Result {
  const cart = d.carts[buyer] || []
  if (!cart.length) return err('Your cart is empty.')
  if (!address.trim()) return err('Enter a delivery address.')
  const lines = cart.map(l => ({ l, p: d.products.find(x => x.id === l.pid)! }))
  for (const { l, p } of lines) { if (!p) return err('An item in your cart was removed.'); if (l.qty > p.stock) return err(`${p.name}: only ${p.stock} in stock.`) }
  const bySeller: Record<string, typeof lines> = {}
  lines.forEach(x => (bySeller[x.p.seller] ||= []).push(x))
  const total = lines.reduce((a, x) => a + x.p.price * x.l.qty, 0)
  const b = user(d, buyer)!
  if (total > b.balance) return err(`Cart total ${fmt(total)} is above your demo balance of ${fmt(b.balance)}. Add money in Wallet.`)
  const made: string[] = []
  for (const [seller, ls] of Object.entries(bySeller)) {
    const t = ls.reduce((a, x) => a + x.p.price * x.l.qty, 0)
    const orderNo = 'ORD-' + Math.floor(6000 + Math.random() * 3999)
    const r = transfer(d, buyer, seller, t, `Order ${orderNo}`, 'order')
    if (!r.ok) return r
    ls.forEach(x => { x.p.stock -= x.l.qty })
    d.orders.unshift({ id: uid('o'), number: orderNo, buyer, seller, address, items: ls.map(x => ({ pid: x.p.id, name: x.p.name, price: x.p.price, qty: x.l.qty })), total: t, status: 'placed', created: Date.now(), txId: r.data.id, history: [{ at: Date.now(), status: 'placed' }] })
    notify(d, seller, `New order ${orderNo} for ${fmt(t)}`); made.push(orderNo)
  }
  d.carts[buyer] = []
  return ok(`Order placed: ${made.join(', ')}. Paid ${fmt(total)} from your demo wallet.`)
}
const FLOW = ['placed', 'confirmed', 'shipped', 'delivered']
export function advanceOrder(d: DB, id: string, actor: string): Result {
  const o = d.orders.find(x => x.id === id); if (!o) return err('Order not found.')
  const i = FLOW.indexOf(o.status); if (i < 0 || i >= FLOW.length - 1) return err('Order cannot advance further.')
  o.status = FLOW[i + 1]; o.history.push({ at: Date.now(), status: o.status })
  notify(d, o.buyer, `Order ${o.number} is now ${o.status}`); return ok(`Order marked ${o.status}.`)
}
export function cancelOrder(d: DB, id: string, actor: string): Result {
  const o = d.orders.find(x => x.id === id); if (!o) return err('Order not found.')
  if (!['placed', 'confirmed'].includes(o.status)) return err('Orders that have shipped can no longer be cancelled. Request a refund instead.')
  const r = transfer(d, o.seller, o.buyer, o.total, `Cancellation refund ${o.number}`, 'refund')
  if (!r.ok) return err('Seller wallet cannot cover the automatic refund. Contact support.')
  o.items.forEach((it: Row) => { const p = d.products.find(x => x.id === it.pid); if (p) p.stock += it.qty })
  o.status = 'cancelled'; o.history.push({ at: Date.now(), status: 'cancelled' })
  notify(d, o.buyer === actor ? o.seller : o.buyer, `Order ${o.number} was cancelled`)
  return ok(`Order cancelled. ${fmt(o.total)} returned to the buyer's wallet.`)
}

/* ---------- messaging ---------- */
export function startConvo(d: DB, me: string, other: string): Result {
  if (me === other) return err('You cannot message yourself.')
  let c = d.convos.find(x => x.members.includes(me) && x.members.includes(other))
  if (!c) { c = { id: uid('c'), members: [me, other], blockedBy: [], reports: [], read: { [me]: Date.now() }, messages: [] }; d.convos.unshift(c) }
  return ok('', c)
}
export function sendMessage(d: DB, id: string, from: string, text: string, att?: Row): Result {
  const c = d.convos.find(x => x.id === id); if (!c) return err('Conversation not found.')
  if (c.blockedBy.length) return err('Messaging is blocked in this conversation.')
  if (!text.trim() && !att) return err('Type a message first.')
  c.messages.push({ id: uid('m'), from, text: text.trim(), at: Date.now(), att }); c.read[from] = Date.now()
  return ok()
}
export const unread = (c: Row, me: string) => c.messages.filter((m: Row) => m.from !== me && m.at > (c.read[me] || 0)).length

/* ---------- KYC ---------- */
export function submitKyc(d: DB, uidv: string, f: Row): Result {
  if (!/^\d{5}-\d{7}-\d$/.test(f.cnic || '')) return err('CNIC format must be 12345-1234567-1. Use dummy numbers only.')
  if (!f.fullName?.trim()) return err('Enter your full name.')
  if (!f.address?.trim()) return err('Enter an address.')
  const u = user(d, uidv)!
  if (u.role === 'merchant' && (!f.business?.trim() || !f.regNo?.trim())) return err('Business name and registration number are required for merchants.')
  if (!f.docs?.length) return err('Attach at least one sample document.')
  d.kyc = d.kyc.filter(k => k.userId !== uidv)
  d.kyc.unshift({ id: uid('k'), userId: uidv, ...f, status: 'under_review', created: Date.now(), reviewedBy: '', reason: '' })
  u.kyc = 'under_review'; audit(d, u.name, 'KYC submitted', ''); return ok('Verification submitted for review.')
}
export function reviewKyc(d: DB, id: string, approve: boolean, reason: string, actor: string): Result {
  const k = d.kyc.find(x => x.id === id); if (!k) return err('Application not found.')
  if (!approve && !reason.trim()) return err('Give a rejection reason so the applicant can fix it.')
  k.status = approve ? 'verified' : 'rejected'; k.reason = approve ? '' : reason; k.reviewedBy = actor
  const u = user(d, k.userId); if (u) u.kyc = k.status
  notify(d, k.userId, approve ? 'Your verification was approved. Higher limits are now active.' : `Your verification was rejected: ${reason}`)
  audit(d, actor, approve ? 'KYC approved' : 'KYC rejected', uname(d, k.userId)); return ok(approve ? 'Applicant verified.' : 'Application rejected.')
}

/* ---------- AML cases ---------- */
export function alertAction(d: DB, id: string, action: 'reviewing' | 'escalated' | 'closed' | 'open', note: string, actor: string): Result {
  const a = d.alerts.find(x => x.id === id); if (!a) return err('Alert not found.')
  if ((action === 'closed' || action === 'escalated') && !note.trim()) return err('Add a note explaining the decision.')
  a.status = action; if (note.trim()) a.notes.push({ at: Date.now(), by: actor, text: note })
  a.history.push({ at: Date.now(), by: actor, action: `Status changed to ${action}` })
  audit(d, actor, `AML alert ${action}`, a.type); return ok(`Alert ${action}.`)
}
export function flagTx(d: DB, txId: string, actor: string, reason: string): Result {
  const t = d.txs.find(x => x.id === txId); if (!t) return err('Transaction not found.')
  if (t.flagged) return err('This transaction is already flagged.')
  t.flagged = true
  d.alerts.unshift({ id: uid('a'), txId, subject: t.to || t.from, type: 'Manually flagged', severity: 'medium', score: t.risk, status: 'open', created: Date.now(), notes: [], history: [{ at: Date.now(), by: actor, action: 'Manually flagged: ' + (reason || 'no reason given') }], str: null })
  audit(d, actor, 'Transaction flagged', t.ref); return ok('Transaction flagged and a case opened.')
}
export function saveStr(d: DB, id: string, narrative: string, stage: string, actor: string): Result {
  const a = d.alerts.find(x => x.id === id); if (!a) return err('Alert not found.')
  if (narrative.trim().length < 20) return err('Write at least a short narrative (20+ characters).')
  a.str = { narrative, stage, updated: Date.now(), by: actor }
  a.history.push({ at: Date.now(), by: actor, action: `Internal STR draft ${stage.replace('_', ' ')}` })
  audit(d, actor, 'Internal STR draft saved', a.type); return ok('Internal STR draft saved. Nothing is sent to any authority.')
}

/* ---------- privacy & security ---------- */
export function setConsent(d: DB, uidv: string, key: string, val: boolean) { (d.consents[uidv] ||= {})[key] = val }
export function dataRequest(d: DB, uidv: string, type: string, detail: string): Result {
  if (!detail.trim()) return err('Describe what you need.')
  d.dataReqs.unshift({ id: uid('dr'), userId: uidv, type, detail, status: 'pending', created: Date.now(), response: '' })
  return ok(`${type} request submitted.`)
}
export function processDataReq(d: DB, id: string, status: string, response: string, actor: string): Result {
  const r = d.dataReqs.find(x => x.id === id); if (!r) return err('Request not found.')
  if (!response.trim()) return err('Add a response for the requester.')
  r.status = status; r.response = response; notify(d, r.userId, `Your ${r.type.toLowerCase()} request was ${status}`)
  audit(d, actor, `Data ${r.type.toLowerCase()} request ${status}`, uname(d, r.userId)); return ok('Request updated.')
}
export function changePassword(d: DB, uidv: string, cur: string, next: string): Result {
  const u = user(d, uidv)!
  if (u.password !== cur) return err('Current password is incorrect.')
  if (next.length < 8 || !/\d/.test(next) || !/[A-Za-z]/.test(next)) return err('New password needs 8+ characters with letters and numbers.')
  if (next === cur) return err('Choose a password different from the current one.')
  u.password = next; audit(d, u.name, 'Password changed', ''); return ok('Password changed.')
}
export function reportIncident(d: DB, by: string, f: Row): Result {
  if (!f.title?.trim() || !f.detail?.trim()) return err('Add a title and describe what happened.')
  d.incidents.unshift({ id: uid('in'), title: f.title, category: f.category || 'PECA', severity: f.severity || 'medium', status: 'reported', reporter: uname(d, by), created: Date.now(), detail: f.detail, timeline: [{ at: Date.now(), text: 'Reported through Security Center' }] })
  audit(d, uname(d, by), 'Incident reported', f.title); return ok('Incident reported. The risk team has been notified.')
}
