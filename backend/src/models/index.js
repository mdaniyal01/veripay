const { Schema, model, models } = require('mongoose')
const S = Schema.Types
const def = (name, fields, opts = {}) => models[name] || model(name, new Schema(fields, { timestamps: true, ...opts }))

const ROLES = ['super_admin', 'compliance', 'cro', 'merchant', 'buyer', 'support']

exports.User = def('User', {
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ROLES, default: 'buyer' },
  business: String, city: String, phone: String,
  balance: { type: Number, default: 0, min: 0 },          // simulated PKR, never real money
  status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  kyc: { type: String, enum: ['not_submitted', 'under_review', 'verified', 'rejected'], default: 'not_submitted' },
  twoFA: { type: Boolean, default: false },
  emailVerified: { type: Boolean, default: false }
})
exports.Transaction = def('Transaction', {
  ref: { type: String, unique: true }, type: { type: String, enum: ['transfer', 'invoice', 'order', 'topup', 'withdraw', 'refund'] },
  from: { type: S.ObjectId, ref: 'User' }, to: { type: S.ObjectId, ref: 'User' }, amount: { type: Number, min: 1, required: true },
  status: { type: String, enum: ['completed', 'pending', 'failed'], default: 'completed' }, note: String, risk: { type: Number, default: 0 }, flagged: { type: Boolean, default: false }
})
exports.Invoice = def('Invoice', {
  number: { type: String, unique: true }, from: { type: S.ObjectId, ref: 'User' }, to: { type: S.ObjectId, ref: 'User' },
  items: [{ name: String, qty: Number, price: Number }], total: Number, due: Date, note: String,
  status: { type: String, enum: ['draft', 'sent', 'paid', 'cancelled'], default: 'draft' }, tx: { type: S.ObjectId, ref: 'Transaction' }
})
exports.PaymentRequest = def('PaymentRequest', {
  code: { type: String, unique: true }, from: { type: S.ObjectId, ref: 'User' }, to: { type: S.ObjectId, ref: 'User' }, amount: Number, note: String,
  status: { type: String, enum: ['pending', 'paid', 'declined', 'cancelled'], default: 'pending' }
})
exports.Settlement = def('Settlement', { ref: String, merchant: { type: S.ObjectId, ref: 'User' }, amount: Number, bank: String, status: { type: String, enum: ['processing', 'settled'], default: 'processing' } })
exports.Refund = def('Refund', { tx: { type: S.ObjectId, ref: 'Transaction' }, by: { type: S.ObjectId, ref: 'User' }, against: { type: S.ObjectId, ref: 'User' }, amount: Number, reason: String, status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' } })
exports.Dispute = def('Dispute', { tx: { type: S.ObjectId, ref: 'Transaction' }, raisedBy: { type: S.ObjectId, ref: 'User' }, against: { type: S.ObjectId, ref: 'User' }, reason: String, status: { type: String, enum: ['open', 'under_review', 'resolved'], default: 'open' }, resolution: String })
exports.Product = def('Product', { seller: { type: S.ObjectId, ref: 'User', index: true }, name: { type: String, required: true }, category: String, price: { type: Number, min: 1 }, stock: { type: Number, min: 0 }, desc: String, image: String, status: { type: String, enum: ['active', 'hidden'], default: 'active' } })
exports.Order = def('Order', {
  number: String, buyer: { type: S.ObjectId, ref: 'User' }, seller: { type: S.ObjectId, ref: 'User' }, address: String,
  items: [{ product: { type: S.ObjectId, ref: 'Product' }, name: String, price: Number, qty: Number }], total: Number,
  status: { type: String, enum: ['placed', 'confirmed', 'shipped', 'delivered', 'cancelled'], default: 'placed' }, tx: { type: S.ObjectId, ref: 'Transaction' }
})
exports.Conversation = def('Conversation', {
  members: [{ type: S.ObjectId, ref: 'User' }], blockedBy: [{ type: S.ObjectId, ref: 'User' }],
  messages: [{ from: { type: S.ObjectId, ref: 'User' }, text: String, att: { type: { type: String }, id: String }, at: { type: Date, default: Date.now } }],
  reports: [{ by: { type: S.ObjectId, ref: 'User' }, reason: String, status: { type: String, default: 'open' }, at: { type: Date, default: Date.now } }]
})
exports.Kyc = def('Kyc', { user: { type: S.ObjectId, ref: 'User', unique: true }, cnic: String, fullName: String, business: String, regNo: String, address: String, docs: [String], status: { type: String, enum: ['under_review', 'verified', 'rejected'], default: 'under_review' }, reason: String, reviewedBy: String })
exports.AmlAlert = def('AmlAlert', {
  tx: { type: S.ObjectId, ref: 'Transaction' }, subject: { type: S.ObjectId, ref: 'User' }, type: String, severity: { type: String, enum: ['low', 'medium', 'high'] }, score: Number,
  status: { type: String, enum: ['open', 'reviewing', 'escalated', 'closed'], default: 'open' },
  notes: [{ by: String, text: String, at: { type: Date, default: Date.now } }], history: [{ by: String, action: String, at: { type: Date, default: Date.now } }],
  str: { narrative: String, stage: String, by: String, updated: Date }
})
exports.AuditLog = def('AuditLog', { actor: String, action: String, detail: String })
exports.Incident = def('Incident', { title: String, category: String, severity: String, status: { type: String, default: 'reported' }, detail: String, reporter: String })
exports.Risk = def('Risk', { category: String, title: String, likelihood: { type: Number, min: 1, max: 5 }, impact: { type: Number, min: 1, max: 5 }, owner: String, status: String })
exports.Ticket = def('Ticket', { user: { type: S.ObjectId, ref: 'User' }, subject: String, body: String, status: { type: String, default: 'open' }, replies: [{ by: String, text: String, at: { type: Date, default: Date.now } }] })
exports.Setting = def('Setting', { key: { type: String, unique: true }, value: S.Mixed })
exports.ROLES = ROLES
