const { User, Transaction, AmlAlert, AuditLog, Setting } = require('./models')

const DEFAULTS = { highValue: 500000, smallTxAmount: 5000, smallTxCount: 4, perTxLimit: 1000000, dailyLimit: 2500000, unverifiedPerTx: 50000, unverifiedDaily: 100000 }
exports.settings = async () => {
  const s = await Setting.findOne({ key: 'platform' }).lean()
  return { ...DEFAULTS, ...(s ? s.value : {}) }
}
exports.audit = (actor, action, detail = '') => AuditLog.create({ actor, action, detail })
exports.ref = () => 'VP-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 8).toUpperCase()
const fmt = n => 'PKR ' + Math.round(n).toLocaleString('en-PK')
exports.fmt = fmt

async function raise(tx, subject, type, severity, score, why) {
  if (type !== 'High-value transaction' && await AmlAlert.exists({ subject, type, status: { $ne: 'closed' } })) return
  await AmlAlert.create({ tx: tx._id, subject, type, severity, score, history: [{ by: 'System', action: 'Alert generated: ' + why }] })
  tx.flagged = true; await tx.save()
}
async function risk(tx, a, b) {
  let r = tx.amount >= 500000 ? 65 : tx.amount >= 100000 ? 38 : tx.amount >= 25000 ? 20 : 8
  if ((a && a.kyc !== 'verified') || (b && b.kyc !== 'verified')) r += 15
  if (tx.type === 'withdraw') r += 6
  return Math.min(99, r)
}
async function aml(tx, a, b, s) {
  if (tx.amount >= s.highValue) await raise(tx, tx.to || tx.from, 'High-value transaction', 'high', Math.max(tx.risk, 70), `amount above ${fmt(s.highValue)}`)
  if (tx.to) {
    const n = await Transaction.countDocuments({ to: tx.to, amount: { $lt: s.smallTxAmount }, createdAt: { $gt: new Date(Date.now() - 864e5) }, type: { $in: ['transfer', 'invoice', 'order'] } })
    if (n >= s.smallTxCount) await raise(tx, tx.to, 'Multiple small transactions', 'medium', Math.max(tx.risk, 75), `${n} transfers below ${fmt(s.smallTxAmount)} in 24h`)
  }
  if (tx.amount >= 100000 && ((a && a.kyc !== 'verified') || (b && b.kyc !== 'verified'))) await raise(tx, (a && a.kyc !== 'verified' ? a : b)._id, 'Unverified party', 'medium', Math.max(tx.risk, 55), 'large payment involving a party without verified KYC')
}

/** Move simulated money between two wallets with limits + AML screening. Throws Error with a user-facing message. */
exports.transfer = async ({ from, to, amount, type = 'transfer', note = '' }) => {
  amount = Number(amount)
  if (!(amount > 0)) throw new Error('Enter an amount greater than zero.')
  const [a, b] = await Promise.all([User.findById(from), User.findById(to)])
  if (!a || !b) throw new Error('Recipient not found.')
  if (String(a._id) === String(b._id)) throw new Error('You cannot send money to yourself.')
  if (a.status !== 'active' || b.status !== 'active') throw new Error('One of the accounts is suspended.')
  const s = await exports.settings()
  const verified = a.kyc === 'verified'
  const perTx = verified ? s.perTxLimit : s.unverifiedPerTx, daily = verified ? s.dailyLimit : s.unverifiedDaily
  if (amount > perTx) throw new Error(`Above your per-transaction limit of ${fmt(perTx)}.`)
  const since = new Date(Date.now() - 864e5)
  const used = await Transaction.aggregate([{ $match: { from: a._id, createdAt: { $gt: since }, status: { $ne: 'failed' }, type: { $in: ['transfer', 'invoice', 'withdraw', 'order'] } } }, { $group: { _id: null, t: { $sum: '$amount' } } }])
  if ((used[0]?.t || 0) + amount > daily) throw new Error(`This would exceed your daily limit of ${fmt(daily)}.`)
  // Atomic debit: only succeeds if balance is sufficient
  const debit = await User.updateOne({ _id: a._id, balance: { $gte: amount } }, { $inc: { balance: -amount } })
  if (!debit.modifiedCount) throw new Error(`Insufficient demo balance. Available: ${fmt(a.balance)}.`)
  await User.updateOne({ _id: b._id }, { $inc: { balance: amount } })
  const tx = new Transaction({ ref: exports.ref(), type, from: a._id, to: b._id, amount, note })
  tx.risk = await risk(tx, a, b); await tx.save(); await aml(tx, a, b, s)
  return tx
}
