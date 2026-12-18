// Usage: npm run seed  (needs MONGODB_URI). Wipes demo collections and inserts sample data.
require('dotenv').config()
const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')
const connect = require('./config/db')
const M = require('./models')

;(async () => {
  await connect()
  await Promise.all(['User', 'Transaction', 'Invoice', 'PaymentRequest', 'Product', 'Order', 'Kyc', 'AmlAlert', 'Risk', 'Incident', 'Setting'].map(n => M[n].deleteMany({})))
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
  console.log('Seeded demo data. All demo passwords: Demo@1234')
  await mongoose.disconnect()
})().catch(e => { console.error(e); process.exit(1) })
