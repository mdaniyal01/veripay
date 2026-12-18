const express = require('express')
const bcrypt = require('bcryptjs')
const { User, Transaction, Invoice, PaymentRequest, Settlement, Refund, Dispute, Product, Order, Conversation, Kyc, AmlAlert, AuditLog, Incident, Risk, Ticket, Setting, ROLES } = require('../models')
const { auth, allow, sign } = require('../middleware/auth')
const svc = require('../services')

const r = express.Router()
const wrap = fn => (req, res, next) => fn(req, res, next).catch(e => e.name === 'CastError' ? res.status(400).json({ error: 'Invalid id.' }) : e.message && !e.status ? res.status(400).json({ error: e.message }) : next(e))
const must = (cond, msg) => { if (!cond) throw new Error(msg) }
const clean = u => { const o = u.toObject ? u.toObject() : u; delete o.passwordHash; return o }
const pwOk = p => typeof p === 'string' && p.length >= 8 && /\d/.test(p) && /[A-Za-z]/.test(p)

r.get('/health', (q, s) => s.json({ ok: true, demo: 'DEMO ENVIRONMENT – NO REAL MONEY OR FINANCIAL TRANSACTIONS' }))

/* ---- auth ---- */
r.post('/auth/register', wrap(async (req, res) => {
  const { name, email, password, role = 'buyer', business, city } = req.body
  must(name?.trim(), 'Enter your name.'); must(/^\S+@\S+\.\S+$/.test(email || ''), 'Enter a valid email address.'); must(pwOk(password), 'Password needs 8+ characters with letters and numbers.')
  must(['buyer', 'merchant'].includes(role), 'Choose buyer or merchant.'); if (role === 'merchant') must(business?.trim(), 'Enter your business name.')
  must(!(await User.exists({ email: email.toLowerCase() })), 'An account with this email already exists.')
  const u = await User.create({ name, email, role, business, city, passwordHash: await bcrypt.hash(password, 10) })
  await svc.audit(u.name, 'Account created', role); res.status(201).json({ message: 'Account created. Verify your email (demo code 123456).', user: clean(u) })
}))
r.post('/auth/verify-email', wrap(async (req, res) => {
  must(req.body.code === '123456', 'Incorrect code. In this demo the code is 123456.')
  const u = await User.findOneAndUpdate({ email: String(req.body.email || '').toLowerCase() }, { emailVerified: true }); must(u, 'No account found.'); res.json({ message: 'Email verified.' })
}))
r.post('/auth/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: String(req.body.email || '').toLowerCase() }).select('+passwordHash')
  must(u && await bcrypt.compare(req.body.password || '', u.passwordHash), 'Email or password is incorrect.')
  must(u.status === 'active', 'This account is suspended.'); must(u.emailVerified, 'Verify your email first.')
  if (u.twoFA) must(req.body.code === '123456', 'Enter the two-factor code (demo: 123456).')
  await svc.audit(u.name, 'Signed in'); res.json({ token: sign(u), user: clean(u) })
}))
r.get('/auth/me', auth, (req, res) => res.json({ user: clean(req.user) }))
r.post('/auth/change-password', auth, wrap(async (req, res) => {
  const u = await User.findById(req.user._id).select('+passwordHash')
  must(await bcrypt.compare(req.body.current || '', u.passwordHash), 'Current password is incorrect.'); must(pwOk(req.body.next), 'New password needs 8+ characters with letters and numbers.')
  u.passwordHash = await bcrypt.hash(req.body.next, 10); await u.save(); await svc.audit(u.name, 'Password changed'); res.json({ message: 'Password changed.' })
}))

/* ---- wallet ---- */
const pay = ['merchant', 'buyer']
r.get('/users/directory', auth, wrap(async (req, res) => res.json(await User.find({ role: { $in: pay }, status: 'active', _id: { $ne: req.user._id } }).select('name business city kyc'))))
r.post('/wallet/transfer', auth, allow(...pay), wrap(async (req, res) => { const t = await svc.transfer({ from: req.user._id, to: req.body.to, amount: req.body.amount, note: req.body.note }); res.status(201).json(t) }))
r.post('/wallet/topup', auth, allow(...pay), wrap(async (req, res) => {
  const amt = Number(req.body.amount); must(amt > 0, 'Enter an amount greater than zero.')
  await User.updateOne({ _id: req.user._id }, { $inc: { balance: amt } })
  res.status(201).json(await Transaction.create({ ref: svc.ref(), type: 'topup', to: req.user._id, amount: amt, note: 'Simulated top-up' }))
}))
r.post('/wallet/withdraw', auth, allow(...pay), wrap(async (req, res) => {
  const amt = Number(req.body.amount); must(amt > 0, 'Enter an amount greater than zero.')
  const d = await User.updateOne({ _id: req.user._id, balance: { $gte: amt } }, { $inc: { balance: -amt } }); must(d.modifiedCount, 'Insufficient demo balance.')
  res.status(201).json(await Transaction.create({ ref: svc.ref(), type: 'withdraw', from: req.user._id, amount: amt, note: 'Simulated withdrawal' }))
}))
r.get('/transactions', auth, wrap(async (req, res) => {
  const q = pay.includes(req.user.role) ? { $or: [{ from: req.user._id }, { to: req.user._id }] } : {}
  res.json(await Transaction.find(q).sort('-createdAt').limit(500).populate('from to', 'name business'))
}))

/* ---- invoices & requests ---- */
r.get('/invoices', auth, allow(...pay), wrap(async (req, res) => res.json(await Invoice.find({ $or: [{ from: req.user._id }, { to: req.user._id, status: { $ne: 'draft' } }] }).sort('-createdAt').populate('from to', 'name business'))))
r.post('/invoices', auth, allow('merchant'), wrap(async (req, res) => {
  const items = (req.body.items || []).filter(i => i.name && i.qty > 0 && i.price >= 0); must(req.body.to, 'Choose who to bill.'); must(items.length, 'Add at least one line item.')
  const n = await Invoice.countDocuments()
  const inv = await Invoice.create({ number: `INV-2026-${String(n + 1).padStart(3, '0')}`, from: req.user._id, to: req.body.to, items, total: items.reduce((a, i) => a + i.qty * i.price, 0), due: req.body.due, note: req.body.note, status: req.body.send ? 'sent' : 'draft' })
  res.status(201).json(inv)
}))
r.post('/invoices/:id/send', auth, allow('merchant'), wrap(async (req, res) => { const i = await Invoice.findOneAndUpdate({ _id: req.params.id, from: req.user._id, status: 'draft' }, { status: 'sent' }, { new: true }); must(i, 'Draft invoice not found.'); res.json(i) }))
r.post('/invoices/:id/pay', auth, allow(...pay), wrap(async (req, res) => {
  const i = await Invoice.findOne({ _id: req.params.id, to: req.user._id, status: 'sent' }); must(i, 'Payable invoice not found.')
  const t = await svc.transfer({ from: req.user._id, to: i.from, amount: i.total, type: 'invoice', note: `Payment for ${i.number}` })
  i.status = 'paid'; i.tx = t._id; await i.save(); res.json({ invoice: i, transaction: t })
}))
r.get('/requests', auth, allow(...pay), wrap(async (req, res) => res.json(await PaymentRequest.find({ $or: [{ from: req.user._id }, { to: req.user._id }] }).sort('-createdAt').populate('from to', 'name business'))))
r.post('/requests', auth, allow(...pay), wrap(async (req, res) => {
  must(Number(req.body.amount) > 0, 'Enter an amount greater than zero.'); must(req.body.to && req.body.to !== String(req.user._id), 'Choose who should pay.')
  res.status(201).json(await PaymentRequest.create({ code: 'PR-' + Math.floor(10000 + Math.random() * 89999), from: req.user._id, to: req.body.to, amount: req.body.amount, note: req.body.note }))
}))
r.post('/requests/:id/pay', auth, allow(...pay), wrap(async (req, res) => {
  const p = await PaymentRequest.findOne({ _id: req.params.id, to: req.user._id, status: 'pending' }); must(p, 'Pending request not found.')
  const t = await svc.transfer({ from: req.user._id, to: p.from, amount: p.amount, note: p.note || p.code }); p.status = 'paid'; await p.save(); res.json({ request: p, transaction: t })
}))
r.post('/requests/:id/cancel', auth, allow(...pay), wrap(async (req, res) => { const p = await PaymentRequest.findOneAndUpdate({ _id: req.params.id, from: req.user._id, status: 'pending' }, { status: 'cancelled' }, { new: true }); must(p, 'Pending request not found.'); res.json(p) }))
r.post('/requests/:id/decline', auth, allow(...pay), wrap(async (req, res) => { const p = await PaymentRequest.findOneAndUpdate({ _id: req.params.id, to: req.user._id, status: 'pending' }, { status: 'declined' }, { new: true }); must(p, 'Pending request not found.'); res.json(p) }))

/* ---- settlements, refunds, disputes ---- */
r.get('/settlements', auth, allow('merchant', 'super_admin'), wrap(async (req, res) => res.json(await Settlement.find(req.user.role === 'merchant' ? { merchant: req.user._id } : {}).sort('-createdAt').populate('merchant', 'business name'))))
r.post('/settlements', auth, allow('merchant'), wrap(async (req, res) => {
  const amt = Number(req.body.amount); must(amt > 0, 'Enter an amount greater than zero.')
  const d = await User.updateOne({ _id: req.user._id, balance: { $gte: amt } }, { $inc: { balance: -amt } }); must(d.modifiedCount, 'Insufficient demo balance.')
  res.status(201).json(await Settlement.create({ ref: 'ST-' + Math.floor(3000 + Math.random() * 6000), merchant: req.user._id, amount: amt, bank: req.body.bank || 'HBL ****4821' }))
}))
r.post('/settlements/:id/settle', auth, allow('super_admin'), wrap(async (req, res) => { const s = await Settlement.findOneAndUpdate({ _id: req.params.id, status: 'processing' }, { status: 'settled' }, { new: true }); must(s, 'Settlement is not processing.'); await svc.audit(req.user.name, 'Settlement marked settled', s.ref); res.json(s) }))
r.post('/refunds', auth, allow(...pay), wrap(async (req, res) => {
  const t = await Transaction.findOne({ _id: req.body.tx, from: req.user._id, status: 'completed' }); must(t, 'Transaction not found.'); must(req.body.reason?.trim(), 'Give a reason.')
  res.status(201).json(await Refund.create({ tx: t._id, by: req.user._id, against: t.to, amount: Math.min(Number(req.body.amount) || t.amount, t.amount), reason: req.body.reason }))
}))
r.post('/refunds/:id/resolve', auth, allow(...pay, 'super_admin'), wrap(async (req, res) => {
  const f = await Refund.findOne({ _id: req.params.id, status: 'pending' }); must(f, 'Refund is not pending.'); must(String(f.against) === String(req.user._id) || req.user.role === 'super_admin', 'Only the seller can resolve this.')
  if (req.body.approve) await svc.transfer({ from: f.against, to: f.by, amount: f.amount, type: 'refund', note: 'Refund' }); f.status = req.body.approve ? 'approved' : 'rejected'; await f.save(); res.json(f)
}))
r.post('/disputes', auth, allow(...pay), wrap(async (req, res) => { const t = await Transaction.findById(req.body.tx); must(t, 'Transaction not found.'); must(req.body.reason?.trim(), 'Describe what went wrong.'); res.status(201).json(await Dispute.create({ tx: t._id, raisedBy: req.user._id, against: String(t.from) === String(req.user._id) ? t.to : t.from, reason: req.body.reason })) }))
r.get('/disputes', auth, allow(...pay, 'support', 'super_admin'), wrap(async (req, res) => res.json(await Dispute.find(pay.includes(req.user.role) ? { $or: [{ raisedBy: req.user._id }, { against: req.user._id }] } : {}).sort('-createdAt'))))
r.patch('/disputes/:id', auth, allow('support', 'super_admin'), wrap(async (req, res) => { must(req.body.status !== 'resolved' || req.body.resolution?.trim(), 'Add a resolution note.'); res.json(await Dispute.findByIdAndUpdate(req.params.id, { status: req.body.status, resolution: req.body.resolution }, { new: true })) }))

/* ---- marketplace ---- */
r.get('/products', auth, wrap(async (req, res) => {
  const q = { status: 'active' }; if (req.query.category) q.category = req.query.category; if (req.query.q) q.name = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
  res.json(await Product.find(q).sort('-createdAt').populate('seller', 'business name kyc'))
}))
r.post('/products', auth, allow('merchant'), wrap(async (req, res) => { const { name, category, price, stock, desc, image } = req.body; must(name?.trim() && Number(price) > 0 && Number(stock) >= 0 && desc?.trim(), 'Name, price, stock and description are required.'); res.status(201).json(await Product.create({ seller: req.user._id, name, category, price, stock, desc, image })) }))
r.put('/products/:id', auth, allow('merchant'), wrap(async (req, res) => { const p = await Product.findOneAndUpdate({ _id: req.params.id, seller: req.user._id }, req.body, { new: true, runValidators: true }); must(p, 'Product not found.'); res.json(p) }))
r.delete('/products/:id', auth, allow('merchant', 'super_admin'), wrap(async (req, res) => { const p = await Product.findOneAndDelete(req.user.role === 'merchant' ? { _id: req.params.id, seller: req.user._id } : { _id: req.params.id }); must(p, 'Product not found.'); res.json({ ok: true }) }))
r.post('/orders/checkout', auth, allow(...pay), wrap(async (req, res) => {
  const { items = [], address } = req.body; must(items.length, 'Your cart is empty.'); must(address?.trim(), 'Enter a delivery address.')
  const prods = await Product.find({ _id: { $in: items.map(i => i.product) }, status: 'active' }); const by = {}
  for (const it of items) { const p = prods.find(x => String(x._id) === it.product); must(p, 'An item is unavailable.'); must(it.qty > 0 && it.qty <= p.stock, `${p.name}: only ${p.stock} in stock.`); must(String(p.seller) !== String(req.user._id), 'You cannot buy your own product.'); (by[p.seller] ||= []).push({ p, qty: it.qty }) }
  const orders = []
  for (const [seller, ls] of Object.entries(by)) {
    const total = ls.reduce((a, x) => a + x.p.price * x.qty, 0)
    const tx = await svc.transfer({ from: req.user._id, to: seller, amount: total, type: 'order', note: 'Marketplace order' })
    for (const x of ls) await Product.updateOne({ _id: x.p._id }, { $inc: { stock: -x.qty } })
    orders.push(await Order.create({ number: 'ORD-' + Math.floor(6000 + Math.random() * 3999), buyer: req.user._id, seller, address, total, tx: tx._id, items: ls.map(x => ({ product: x.p._id, name: x.p.name, price: x.p.price, qty: x.qty })) }))
  }
  res.status(201).json(orders)
}))
r.get('/orders', auth, allow(...pay), wrap(async (req, res) => res.json(await Order.find({ $or: [{ buyer: req.user._id }, { seller: req.user._id }] }).sort('-createdAt').populate('buyer seller', 'name business'))))
const FLOW = ['placed', 'confirmed', 'shipped', 'delivered']
r.post('/orders/:id/advance', auth, allow('merchant'), wrap(async (req, res) => { const o = await Order.findOne({ _id: req.params.id, seller: req.user._id }); must(o, 'Order not found.'); const i = FLOW.indexOf(o.status); must(i >= 0 && i < 3, 'Order cannot advance.'); o.status = FLOW[i + 1]; await o.save(); res.json(o) }))
r.post('/orders/:id/cancel', auth, allow(...pay), wrap(async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, $or: [{ buyer: req.user._id }, { seller: req.user._id }] }); must(o, 'Order not found.'); must(['placed', 'confirmed'].includes(o.status), 'Shipped orders cannot be cancelled.')
  await svc.transfer({ from: o.seller, to: o.buyer, amount: o.total, type: 'refund', note: 'Order cancellation' })
  for (const it of o.items) await Product.updateOne({ _id: it.product }, { $inc: { stock: it.qty } }); o.status = 'cancelled'; await o.save(); res.json(o)
}))

/* ---- messaging ---- */
r.get('/conversations', auth, allow(...pay), wrap(async (req, res) => res.json(await Conversation.find({ members: req.user._id }).populate('members', 'name business'))))
r.post('/conversations', auth, allow(...pay), wrap(async (req, res) => { must(req.body.with && req.body.with !== String(req.user._id), 'Choose someone else.'); res.json(await Conversation.findOne({ members: { $all: [req.user._id, req.body.with] } }) || await Conversation.create({ members: [req.user._id, req.body.with] })) }))
r.post('/conversations/:id/messages', auth, allow(...pay), wrap(async (req, res) => {
  const c = await Conversation.findOne({ _id: req.params.id, members: req.user._id }); must(c, 'Conversation not found.'); must(!c.blockedBy.length, 'Messaging is blocked.'); must(req.body.text?.trim() || req.body.att, 'Type a message first.')
  c.messages.push({ from: req.user._id, text: req.body.text, att: req.body.att }); await c.save(); res.status(201).json(c)
}))
r.post('/conversations/:id/report', auth, allow(...pay), wrap(async (req, res) => { const c = await Conversation.findOneAndUpdate({ _id: req.params.id, members: req.user._id }, { $push: { reports: { by: req.user._id, reason: req.body.reason } } }, { new: true }); must(c, 'Conversation not found.'); res.json({ ok: true }) }))
r.post('/conversations/:id/block', auth, allow(...pay), wrap(async (req, res) => { const c = await Conversation.findOneAndUpdate({ _id: req.params.id, members: req.user._id }, { $addToSet: { blockedBy: req.user._id } }, { new: true }); must(c, 'Conversation not found.'); res.json(c) }))

/* ---- KYC ---- */
r.post('/kyc', auth, allow(...pay), wrap(async (req, res) => {
  const b = req.body; must(/^\d{5}-\d{7}-\d$/.test(b.cnic || ''), 'CNIC format must be 12345-1234567-1 (dummy numbers only).'); must(b.fullName?.trim() && b.address?.trim(), 'Name and address are required.'); must(b.docs?.length, 'Attach at least one sample document.')
  if (req.user.role === 'merchant') must(b.business?.trim() && b.regNo?.trim(), 'Business name and registration number are required.')
  const k = await Kyc.findOneAndUpdate({ user: req.user._id }, { ...b, user: req.user._id, status: 'under_review', reason: '' }, { upsert: true, new: true }); await User.updateOne({ _id: req.user._id }, { kyc: 'under_review' }); res.status(201).json(k)
}))
r.get('/kyc', auth, wrap(async (req, res) => res.json(pay.includes(req.user.role) ? await Kyc.findOne({ user: req.user._id }) : (must(['super_admin', 'compliance'].includes(req.user.role), 'Not allowed.'), await Kyc.find().sort('-createdAt').populate('user', 'name business')))))
r.post('/kyc/:id/review', auth, allow('super_admin', 'compliance'), wrap(async (req, res) => {
  const { approve, reason } = req.body; must(approve || reason?.trim(), 'Give a rejection reason.')
  const k = await Kyc.findByIdAndUpdate(req.params.id, { status: approve ? 'verified' : 'rejected', reason: approve ? '' : reason, reviewedBy: req.user.name }, { new: true }); must(k, 'Application not found.')
  await User.updateOne({ _id: k.user }, { kyc: k.status }); await svc.audit(req.user.name, approve ? 'KYC approved' : 'KYC rejected', String(k.user)); res.json(k)
}))

/* ---- AML ---- */
r.get('/aml/alerts', auth, allow('super_admin', 'compliance', 'cro'), wrap(async (req, res) => res.json(await AmlAlert.find().sort('-createdAt').populate('subject', 'name business').populate('tx'))))
r.post('/aml/alerts/:id/status', auth, allow('super_admin', 'compliance'), wrap(async (req, res) => {
  const { status, note } = req.body; must(['open', 'reviewing', 'escalated', 'closed'].includes(status), 'Invalid status.'); must(!['closed', 'escalated'].includes(status) || note?.trim(), 'Add a note explaining the decision.')
  const a = await AmlAlert.findById(req.params.id); must(a, 'Alert not found.'); a.status = status; if (note) a.notes.push({ by: req.user.name, text: note }); a.history.push({ by: req.user.name, action: `Status changed to ${status}` }); await a.save(); res.json(a)
}))
r.put('/aml/alerts/:id/str', auth, allow('super_admin', 'compliance'), wrap(async (req, res) => { must(req.body.narrative?.trim().length >= 20, 'Write at least 20 characters.'); res.json(await AmlAlert.findByIdAndUpdate(req.params.id, { str: { narrative: req.body.narrative, stage: req.body.stage || 'draft', by: req.user.name, updated: new Date() } }, { new: true })) /* internal only, never filed */ }))

/* ---- risk / CRO ---- */
const crud = (path, Model, roles) => {
  r.get(path, auth, allow(...roles), wrap(async (q, s) => s.json(await Model.find().sort('-createdAt'))))
  r.post(path, auth, allow(...roles), wrap(async (q, s) => s.status(201).json(await Model.create(q.body))))
  r.put(path + '/:id', auth, allow(...roles), wrap(async (q, s) => { const d = await Model.findByIdAndUpdate(q.params.id, q.body, { new: true, runValidators: true }); must(d, 'Not found.'); s.json(d) }))
  r.delete(path + '/:id', auth, allow(...roles), wrap(async (q, s) => { await Model.findByIdAndDelete(q.params.id); s.json({ ok: true }) }))
}
crud('/risks', Risk, ['cro', 'super_admin'])
r.get('/incidents', auth, allow('cro', 'super_admin', 'compliance'), wrap(async (q, s) => s.json(await Incident.find().sort('-createdAt'))))
r.post('/incidents', auth, wrap(async (req, res) => { must(req.body.title?.trim() && req.body.detail?.trim(), 'Add a title and details.'); res.status(201).json(await Incident.create({ ...req.body, reporter: req.user.name })) }))
r.put('/incidents/:id', auth, allow('cro', 'super_admin'), wrap(async (req, res) => res.json(await Incident.findByIdAndUpdate(req.params.id, req.body, { new: true }))))

/* ---- admin ---- */
r.get('/admin/users', auth, allow('super_admin', 'support'), wrap(async (q, s) => s.json(await User.find().sort('-createdAt'))))
r.patch('/admin/users/:id', auth, allow('super_admin'), wrap(async (req, res) => {
  const patch = {}; if (req.body.status) { must(['active', 'suspended'].includes(req.body.status), 'Invalid status.'); patch.status = req.body.status } if (req.body.role) { must(ROLES.includes(req.body.role), 'Invalid role.'); patch.role = req.body.role }
  must(String(req.params.id) !== String(req.user._id), 'You cannot change your own account here.'); const u = await User.findByIdAndUpdate(req.params.id, patch, { new: true }); must(u, 'User not found.'); await svc.audit(req.user.name, 'User updated', u.email + ' ' + JSON.stringify(patch)); res.json(u)
}))
r.get('/admin/settings', auth, allow('super_admin'), wrap(async (q, s) => s.json(await svc.settings())))
r.put('/admin/settings', auth, allow('super_admin'), wrap(async (req, res) => { const v = {}; for (const [k, x] of Object.entries(req.body)) { must(Number(x) >= 0, `${k} must be zero or more.`); v[k] = Number(x) } await Setting.findOneAndUpdate({ key: 'platform' }, { value: v }, { upsert: true }); await svc.audit(req.user.name, 'Platform settings updated'); res.json(await svc.settings()) }))
r.get('/audit', auth, allow('super_admin', 'compliance', 'cro'), wrap(async (q, s) => s.json(await AuditLog.find().sort('-createdAt').limit(500))))
r.get('/tickets', auth, wrap(async (req, res) => res.json(await Ticket.find(['support', 'super_admin'].includes(req.user.role) ? {} : { user: req.user._id }).sort('-createdAt'))))
r.post('/tickets', auth, wrap(async (req, res) => { must(req.body.subject?.trim() && req.body.body?.trim(), 'Add a subject and details.'); res.status(201).json(await Ticket.create({ user: req.user._id, subject: req.body.subject, body: req.body.body })) }))
r.post('/tickets/:id/reply', auth, wrap(async (req, res) => { must(req.body.text?.trim(), 'Write a reply.'); res.json(await Ticket.findByIdAndUpdate(req.params.id, { $push: { replies: { by: req.user.name, text: req.body.text } } }, { new: true })) }))

module.exports = r
