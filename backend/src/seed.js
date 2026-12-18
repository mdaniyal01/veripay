// Usage: npm run seed  (needs MONGODB_URI). Wipes demo collections and inserts sample data.
require('dotenv').config()
const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')
const connect = require('./config/db')
const M = require('./models')

;(async () => {
  await connect()
  await Promise.all(['User', 'Transaction', 'Invoice', 'PaymentRequest', 'Settlement', 'Product', 'Order', 'Kyc', 'AmlAlert', 'Risk', 'Incident', 'Setting'].map(n => M[n].deleteMany({})))
  const hash = await bcrypt.hash('Demo@1234', 10)
  const mk = (name, email, role, extra = {}) => ({ name, email, role, passwordHash: hash, emailVerified: true, kyc: 'verified', ...extra })
  const [admin, comp, cro, ali, bilal, sana, hamza, support] = await M.User.insertMany([
    mk('Ayesha Malik', 'admin@veripay.demo', 'super_admin'), mk('Usman Farooq', 'compliance@veripay.demo', 'compliance'), mk('Mohammad Daniyal', 'cro@veripay.demo', 'cro'),
    mk('Ali Raza', 'ali@alitraders.demo', 'merchant', { business: 'Ali Traders', city: 'Lahore', balance: 1240000 }),
    mk('Bilal Ahmed', 'bilal@bilalwholesale.demo', 'merchant', { business: 'Bilal Wholesale', city: 'Faisalabad', balance: 865000 }),
    mk('Sana Iqbal', 'sana@sanatextiles.demo', 'merchant', { business: 'Sana Textiles', city: 'Karachi', balance: 410000, kyc: 'under_review' }),
    mk('Hamza Khan', 'buyer@veripay.demo', 'buyer', { city: 'Islamabad', balance: 250000, kyc: 'under_review' }),
    mk('Rabia Siddiqui', 'support@veripay.demo', 'support')
  ])
  await M.Product.insertMany([
    { seller: ali._id, name: 'Cotton Yarn 30s – 40kg bale', category: 'Raw Materials', price: 10000, stock: 220, desc: 'Combed cotton yarn, 40kg bale.' },
    { seller: bilal._id, name: 'Basmati Rice – 25kg sack', category: 'Food & Grocery', price: 7800, stock: 540, desc: 'Aged super kernel basmati.' },
    { seller: sana._id, name: 'Printed Lawn – per metre (min 100m)', category: 'Textiles', price: 380, stock: 12000, desc: 'Digital printed lawn, 44 inch.' }
  ])
  await M.Risk.insertMany([
    { category: 'AML', title: 'Structuring through repeated small transfers', likelihood: 4, impact: 4, owner: 'Usman Farooq', status: 'Mitigating' },
    { category: 'PECA', title: 'Account takeover through credential stuffing', likelihood: 4, impact: 4, owner: 'Ayesha Malik', status: 'Mitigating' },
    { category: 'PDP', title: 'Unauthorised access to KYC documents', likelihood: 3, impact: 5, owner: 'Ayesha Malik', status: 'Open' }
  ])
  await M.Kyc.insertMany([{ user: sana._id, cnic: '42101-1112223-9', fullName: 'Sana Iqbal', business: 'Sana Textiles', regNo: 'NTN-0000003', address: 'SITE Area, Karachi', docs: ['cnic_front.jpg'], status: 'under_review' }])

  // ---- demo payments history so charts are not empty ----
  const DAY = 864e5, now = Date.now()
  let seedN = 7; const rnd = () => (seedN = (seedN * 16807) % 2147483647) / 2147483647
  const people = [ali, bilal, sana, hamza], kinds = ['invoice', 'invoice', 'transfer', 'order', 'order']
  const txs = []
  for (let i = 0; i < 60; i++) {
    const from = people[Math.floor(rnd() * 4)]; let to = people[Math.floor(rnd() * 4)]; if (String(to._id) === String(from._id)) to = from === ali ? bilal : ali
    const amount = Math.round((8000 + rnd() * 380000) / 500) * 500
    txs.push({ ref: `VP-SEED-${1000 + i}`, type: kinds[Math.floor(rnd() * 5)], from: from._id, to: to._id, amount, status: rnd() > 0.93 ? 'failed' : rnd() > 0.9 ? 'pending' : 'completed', note: 'Demo transaction', risk: Math.min(60, 8 + Math.floor(amount / 12000)), createdAt: new Date(now - Math.floor(rnd() * 175) * DAY - Math.floor(rnd() * DAY)) })
  }
  const small = []
  for (let i = 0; i < 6; i++) small.push({ ref: `VP-SEED-S${i}`, type: 'transfer', from: hamza._id, to: sana._id, amount: 2000 + i * 350, note: 'Gift', risk: 78, flagged: true, createdAt: new Date(now - 3600000 * (i + 1)) })
  const big = { ref: 'VP-SEED-BIG1', type: 'invoice', from: bilal._id, to: ali._id, amount: 850000, note: 'Bulk cotton order', risk: 71, flagged: true, createdAt: new Date(now - 2 * DAY) }
  const saved = await M.Transaction.insertMany([...txs, ...small, big])
  await M.AmlAlert.insertMany([
    { tx: saved[60]._id, subject: sana._id, type: 'Multiple small transactions', severity: 'medium', score: 78, history: [{ by: 'System', action: 'Alert generated: 6 transfers below PKR 5,000 in 24h to one merchant' }] },
    { tx: saved[66]._id, subject: ali._id, type: 'High-value transaction', severity: 'high', score: 71, status: 'reviewing', history: [{ by: 'System', action: 'Alert generated: amount above PKR 500,000' }] }
  ])
  const due = d => new Date(now + d * DAY)
  await M.Invoice.insertMany([
    { number: 'INV-2026-001', from: ali._id, to: bilal._id, items: [{ name: 'Cotton yarn 30s (bale)', qty: 10, price: 10000 }], total: 100000, due: due(11), status: 'sent' },
    { number: 'INV-2026-002', from: bilal._id, to: ali._id, items: [{ name: 'Packaging cartons', qty: 400, price: 250 }], total: 100000, due: due(-6), status: 'paid' },
    { number: 'INV-2026-003', from: sana._id, to: ali._id, items: [{ name: 'Printed lawn fabric (m)', qty: 1200, price: 380 }], total: 456000, due: due(-10), status: 'sent' },
    { number: 'INV-2026-004', from: ali._id, to: sana._id, items: [{ name: 'Dyes assorted', qty: 50, price: 3200 }], total: 160000, due: due(14), status: 'draft' }
  ])
  await M.PaymentRequest.insertMany([
    { code: 'PR-48213', from: ali._id, to: bilal._id, amount: 100000, note: 'Advance for April wholesale lot' },
    { code: 'PR-48177', from: bilal._id, to: ali._id, amount: 42000, note: 'Freight reimbursement', status: 'paid' }
  ])
  await M.Settlement.insertMany([ali, bilal, sana].flatMap((m, k) => [0, 1, 2].map(j => ({ ref: `ST-${2000 + k * 10 + j}`, merchant: m._id, amount: 120000 + k * 40000 + j * 55000, bank: 'HBL ****4821', status: j === 0 && k === 0 ? 'processing' : 'settled', createdAt: new Date(now - (j * 9 + 2) * DAY) }))))
  console.log('Seeded demo data. All demo passwords: Demo@1234')
  await mongoose.disconnect()
})().catch(e => { console.error(e); process.exit(1) })
