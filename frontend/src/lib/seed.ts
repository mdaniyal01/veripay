import type { DB, User } from './types'
import { DAY } from './utils'

let s = 7
const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]

export function makeSeed(): DB {
  const now = Date.now()
  const mk = (id: string, name: string, email: string, role: any, extra: Partial<User> = {}): User => ({
    id, name, email, password: 'Demo@1234', role, balance: 0, status: 'active', kyc: 'verified',
    twoFA: false, emailVerified: true, created: now - 200 * DAY, ...extra
  })
  const users: User[] = [
    mk('u_admin', 'Ayesha Malik', 'admin@veripay.demo', 'super_admin'),
    mk('u_comp', 'Usman Farooq', 'compliance@veripay.demo', 'compliance'),
    mk('u_cro', 'Mohammad Daniyal', 'cro@veripay.demo', 'cro'),
    mk('u_ali', 'Ali Raza', 'ali@alitraders.demo', 'merchant', { business: 'Ali Traders', city: 'Lahore', balance: 1240000 }),
    mk('u_bilal', 'Bilal Ahmed', 'bilal@bilalwholesale.demo', 'merchant', { business: 'Bilal Wholesale', city: 'Faisalabad', balance: 865000 }),
    mk('u_sana', 'Sana Iqbal', 'sana@sanatextiles.demo', 'merchant', { business: 'Sana Textiles', city: 'Karachi', balance: 410000, kyc: 'under_review' }),
    mk('u_hamza', 'Hamza Khan', 'buyer@veripay.demo', 'buyer', { city: 'Islamabad', balance: 250000, kyc: 'under_review' }),
    mk('u_support', 'Rabia Siddiqui', 'support@veripay.demo', 'support'),
    mk('u_zain', 'Zain Traders (new)', 'zain@zaintraders.demo', 'merchant', { business: 'Zain Traders', city: 'Multan', balance: 35000, kyc: 'not_submitted', created: now - 6 * DAY })
  ]

  const parties = ['u_ali', 'u_bilal', 'u_sana', 'u_hamza']
  const types = ['invoice', 'invoice', 'transfer', 'order', 'order']
  const txs: any[] = []
  for (let i = 0; i < 64; i++) {
    const from = pick(parties); let to = pick(parties); if (to === from) to = 'u_ali' === from ? 'u_bilal' : 'u_ali'
    const age = Math.floor(rnd() * 175)
    const st = rnd() > 0.93 ? 'failed' : rnd() > 0.9 ? 'pending' : 'completed'
    const amount = Math.round((8000 + rnd() * 380000) / 500) * 500
    txs.push({ id: 't_' + i, ref: `VP-SEED-${1000 + i}`, type: pick(types), from, to, amount, status: st, note: 'Demo transaction', created: now - age * DAY - Math.floor(rnd() * DAY), risk: Math.min(60, 8 + Math.floor(amount / 12000)), flagged: false })
  }
  // suspicious pattern: many small payments into Sana Textiles
  const patt: string[] = []
  for (let i = 0; i < 6; i++) {
    const id = 't_small_' + i; patt.push(id)
    txs.push({ id, ref: `VP-SEED-S${i}`, type: 'transfer', from: i % 2 ? 'u_hamza' : 'u_zain', to: 'u_sana', amount: 2000 + i * 350, status: 'completed', note: 'Gift', created: now - 3600000 * (i + 1), risk: 78, flagged: true })
  }
  txs.push({ id: 't_big', ref: 'VP-SEED-BIG1', type: 'invoice', from: 'u_bilal', to: 'u_ali', amount: 850000, status: 'completed', note: 'Bulk cotton order', created: now - 2 * DAY, risk: 71, flagged: true })
  txs.sort((a, b) => b.created - a.created)

  const alerts = [
    { id: 'a1', txId: 't_small_0', subject: 'u_sana', type: 'Multiple small transactions', severity: 'medium', score: 78, status: 'open', created: now - 3600000, notes: [], history: [{ at: now - 3600000, by: 'System', action: 'Alert generated: 6 transfers below PKR 5,000 in 24h to one merchant' }], str: null },
    { id: 'a2', txId: 't_big', subject: 'u_ali', type: 'High-value transaction', severity: 'high', score: 71, status: 'reviewing', created: now - 2 * DAY, notes: [{ at: now - DAY, by: 'Usman Farooq', text: 'Invoice and counterparty match. Awaiting supporting purchase order.' }], history: [{ at: now - 2 * DAY, by: 'System', action: 'Alert generated: amount above PKR 500,000 threshold' }, { at: now - DAY, by: 'Usman Farooq', action: 'Status changed to reviewing' }], str: null },
    { id: 'a3', txId: 't_3', subject: 'u_bilal', type: 'Unverified party', severity: 'low', score: 42, status: 'closed', created: now - 20 * DAY, notes: [{ at: now - 18 * DAY, by: 'Usman Farooq', text: 'KYC completed afterwards. No further action.' }], history: [{ at: now - 20 * DAY, by: 'System', action: 'Alert generated' }, { at: now - 18 * DAY, by: 'Usman Farooq', action: 'Closed' }], str: null }
  ]

  const inv = (id: string, n: string, from: string, to: string, items: any[], st: string, off: number, due: number) => ({
    id, number: n, from, to, items, status: st, created: now - off * DAY, due: now + due * DAY, note: '', total: items.reduce((a, i) => a + i.qty * i.price, 0), txId: null as any
  })
  const invoices = [
    inv('i1', 'INV-2026-001', 'u_ali', 'u_bilal', [{ name: 'Cotton yarn 30s (bale)', qty: 10, price: 10000 }], 'sent', 3, 11),
    inv('i2', 'INV-2026-002', 'u_bilal', 'u_ali', [{ name: 'Packaging cartons', qty: 400, price: 250 }], 'paid', 20, -6),
    inv('i3', 'INV-2026-003', 'u_sana', 'u_ali', [{ name: 'Printed lawn fabric (m)', qty: 1200, price: 380 }], 'sent', 25, -10),
    inv('i4', 'INV-2026-004', 'u_ali', 'u_sana', [{ name: 'Dyes assorted', qty: 50, price: 3200 }], 'draft', 1, 14)
  ]
  invoices[1].txId = 't_6'

  const requests = [
    { id: 'r1', code: 'PR-48213', from: 'u_ali', to: 'u_bilal', amount: 100000, note: 'Advance for April wholesale lot', status: 'pending', created: now - DAY },
    { id: 'r2', code: 'PR-48177', from: 'u_bilal', to: 'u_ali', amount: 42000, note: 'Freight reimbursement', status: 'paid', created: now - 9 * DAY }
  ]

  const settlements = ['u_ali', 'u_bilal', 'u_sana'].flatMap((m, k) => [0, 1, 2].map(j => ({
    id: `s_${m}_${j}`, merchant: m, amount: 120000 + k * 40000 + j * 55000, bank: 'HBL ****4821', status: j === 0 && k === 0 ? 'processing' : 'settled', created: now - (j * 9 + 2) * DAY, ref: `ST-${2000 + k * 10 + j}`
  })))

  const cats = ['Textiles', 'Raw Materials', 'Packaging', 'Electronics', 'Food & Grocery', 'Machinery']
  const P = (id: string, seller: string, name: string, category: string, price: number, stock: number, desc: string) => ({ id, seller, name, category, price, stock, desc, image: '', status: 'active', created: now - 40 * DAY })
  const products = [
    P('p1', 'u_ali', 'Cotton Yarn 30s – 40kg bale', 'Raw Materials', 10000, 220, 'Combed cotton yarn, 40kg bale, spun in Lahore. Suitable for weaving and knitting.'),
    P('p2', 'u_ali', 'Corrugated Cartons – pack of 100', 'Packaging', 26000, 90, 'Five-ply export-grade cartons, 18x12x10 in.'),
    P('p3', 'u_bilal', 'Basmati Rice – 25kg sack', 'Food & Grocery', 7800, 540, 'Aged super kernel basmati, 25kg PP sack.'),
    P('p4', 'u_bilal', 'Cooking Oil – 16L tin', 'Food & Grocery', 9400, 310, 'Refined canola oil, 16L tin, carton of 1.'),
    P('p5', 'u_sana', 'Printed Lawn – per metre (min 100m)', 'Textiles', 380, 12000, 'Digital printed lawn, 44-inch width. Minimum 100 metres.'),
    P('p6', 'u_sana', 'Dyed Cambric – per metre (min 200m)', 'Textiles', 310, 8000, 'Solid dyed cambric, 60 inch, colour-fast.'),
    P('p7', 'u_ali', 'Industrial Sewing Machine Needles – 1000 pcs', 'Machinery', 14500, 60, 'Assorted sizes 9–18, box of 1000.'),
    P('p8', 'u_bilal', 'LED Tube Light 18W – carton of 40', 'Electronics', 31000, 75, 'T8 LED tubes, 1-year replacement warranty.')
  ]

  const o = (id: string, buyer: string, seller: string, pid: string, qty: number, st: string, off: number) => {
    const p = products.find(x => x.id === pid)!
    return { id, number: 'ORD-' + (5000 + Number(id.slice(1))), buyer, seller, items: [{ pid, name: p.name, price: p.price, qty }], total: p.price * qty, status: st, created: now - off * DAY, history: [{ at: now - off * DAY, status: 'placed' }] }
  }
  const orders = [o('o1', 'u_hamza', 'u_ali', 'p1', 5, 'shipped', 4), o('o2', 'u_hamza', 'u_bilal', 'p3', 20, 'delivered', 15), o('o3', 'u_bilal', 'u_sana', 'p5', 300, 'placed', 1), o('o4', 'u_ali', 'u_bilal', 'p4', 10, 'confirmed', 2)]

  const convos = [
    { id: 'c1', members: ['u_hamza', 'u_ali'], blockedBy: [], reports: [], read: { u_hamza: now, u_ali: now - 5 * 3600000 }, messages: [
      { id: 'm1', from: 'u_hamza', text: 'Salam, can you do 8,800 per bale for 20 bales?', at: now - 6 * 3600000 },
      { id: 'm2', from: 'u_ali', text: 'Wa alaikum assalam. For 20 bales I can offer 9,500 with free delivery to Islamabad.', at: now - 5 * 3600000 } ] },
    { id: 'c2', members: ['u_bilal', 'u_ali'], blockedBy: [], reports: [{ by: 'u_ali', reason: 'Spam links in message', at: now - 3600000, status: 'open' }], read: { u_bilal: now, u_ali: now }, messages: [
      { id: 'm3', from: 'u_bilal', text: 'Please check invoice INV-2026-001', at: now - 2 * DAY },
      { id: 'm4', from: 'u_bilal', text: 'Win big at fastcash-offers.example now!!', at: now - 3600000 * 1.5 } ] }
  ]

  const kyc = [
    { id: 'k1', userId: 'u_ali', cnic: '35202-1234567-1', fullName: 'Ali Raza', business: 'Ali Traders', regNo: 'NTN-0000001', address: 'Shop 14, Azam Cloth Market, Lahore', docs: ['cnic_front.jpg', 'ntn_certificate.pdf'], status: 'verified', created: now - 150 * DAY, reviewedBy: 'Usman Farooq', reason: '' },
    { id: 'k2', userId: 'u_bilal', cnic: '33100-7654321-5', fullName: 'Bilal Ahmed', business: 'Bilal Wholesale', regNo: 'NTN-0000002', address: 'Ghulam Muhammad Abad, Faisalabad', docs: ['cnic_front.jpg', 'secp_form.pdf'], status: 'verified', created: now - 140 * DAY, reviewedBy: 'Usman Farooq', reason: '' },
    { id: 'k3', userId: 'u_sana', cnic: '42101-1112223-9', fullName: 'Sana Iqbal', business: 'Sana Textiles', regNo: 'NTN-0000003', address: 'SITE Area, Karachi', docs: ['cnic_front.jpg', 'ntn_certificate.pdf'], status: 'under_review', created: now - 2 * DAY, reviewedBy: '', reason: '' },
    { id: 'k4', userId: 'u_hamza', cnic: '61101-9998887-3', fullName: 'Hamza Khan', business: '', regNo: '', address: 'F-8, Islamabad', docs: ['cnic_front.jpg'], status: 'under_review', created: now - DAY, reviewedBy: '', reason: '' }
  ]

  const risks = [
    ['AML', 'Structuring through repeated small transfers', 4, 4, 'Usman Farooq', 'Mitigating'],
    ['AML', 'Onboarding merchants with incomplete beneficial ownership data', 3, 4, 'Usman Farooq', 'Open'],
    ['PS&EFT', 'Settlement delay or mismatch with partner bank', 3, 4, 'Mohammad Daniyal', 'Mitigating'],
    ['PS&EFT', 'Wallet float not fully backed by safeguarded funds', 2, 5, 'Mohammad Daniyal', 'Open'],
    ['PDP', 'Unauthorised access to merchant KYC documents', 3, 5, 'Ayesha Malik', 'Mitigating'],
    ['PDP', 'Data retained longer than stated purpose', 3, 3, 'Ayesha Malik', 'Open'],
    ['PECA', 'Account takeover through credential stuffing', 4, 4, 'Ayesha Malik', 'Mitigating'],
    ['PECA', 'Phishing of merchants using fake payment links', 4, 3, 'Rabia Siddiqui', 'Open'],
    ['Operational', 'Gateway downtime during peak trading days', 3, 3, 'Ayesha Malik', 'Accepted'],
    ['Operational', 'Key-person dependency in compliance function', 2, 3, 'Mohammad Daniyal', 'Open']
  ].map((r, i) => ({ id: 'rk' + i, category: r[0], title: r[1], likelihood: r[2], impact: r[3], owner: r[4], status: r[5], created: now - (30 + i) * DAY }))

  const incidents = [
    { id: 'in1', title: 'Spike in failed logins on merchant accounts', category: 'PECA', severity: 'high', status: 'investigating', reporter: 'Ayesha Malik', created: now - 3 * DAY, detail: 'Over 300 failed logins from a small IP range within 20 minutes.', timeline: [{ at: now - 3 * DAY, text: 'Detected by login monitoring' }, { at: now - 3 * DAY + 3600000, text: 'IP range blocked; affected users notified' }] },
    { id: 'in2', title: 'Support agent opened KYC folder without a ticket', category: 'PDP', severity: 'medium', status: 'contained', reporter: 'Usman Farooq', created: now - 12 * DAY, detail: 'Access logged in the audit trail; agent retrained.', timeline: [{ at: now - 12 * DAY, text: 'Found during monthly audit-log review' }] },
    { id: 'in3', title: 'Delayed settlement batch', category: 'PS&EFT', severity: 'low', status: 'closed', reporter: 'Mohammad Daniyal', created: now - 30 * DAY, detail: 'Batch delayed 4 hours by partner bank maintenance.', timeline: [{ at: now - 30 * DAY, text: 'Batch completed after delay' }] }
  ]

  const cro = {
    appetite: [
      { id: 'ap1', category: 'AML', level: 'Low', statement: 'Zero appetite for onboarding merchants without completed KYC. Transactions above the high-value threshold are always reviewed.', metric: 'Open high-severity AML alerts older than 3 days', threshold: '0' },
      { id: 'ap2', category: 'PS&EFT', level: 'Low', statement: 'Customer wallet balances must be matched by simulated safeguarded funds at all times.', metric: 'Unreconciled settlement items', threshold: '≤ 2' },
      { id: 'ap3', category: 'PDP', level: 'Low', statement: 'Personal data requests are answered inside the stated period.', metric: 'Data requests older than 30 days', threshold: '0' },
      { id: 'ap4', category: 'PECA', level: 'Moderate', statement: 'Some login friction is accepted to reduce account takeover.', metric: 'Accounts without 2FA (merchants)', threshold: '≤ 40%' },
      { id: 'ap5', category: 'Operational', level: 'Moderate', statement: 'Short gateway outages are tolerated outside trading hours.', metric: 'Monthly downtime (minutes)', threshold: '≤ 60' }
    ],
    ownership: [
      { id: 'ow1', area: 'AML & fraud monitoring', owner: 'Usman Farooq', role: 'Compliance Officer', deputy: 'Rabia Siddiqui' },
      { id: 'ow2', area: 'Cybersecurity & PECA', owner: 'Ayesha Malik', role: 'Super Admin', deputy: 'Usman Farooq' },
      { id: 'ow3', area: 'Data protection', owner: 'Ayesha Malik', role: 'Super Admin', deputy: 'Rabia Siddiqui' },
      { id: 'ow4', area: 'Payments & settlement (PS&EFT)', owner: 'Mohammad Daniyal', role: 'Chief Risk Officer', deputy: 'Ayesha Malik' },
      { id: 'ow5', area: 'SME onboarding', owner: 'Mohammad Daniyal', role: 'Chief Risk Officer', deputy: 'Usman Farooq' }
    ],
    controls: [
      { id: 'c1', name: 'KYC before wallet limits increase', type: 'Preventive', category: 'AML', status: 'Effective', lastTested: now - 20 * DAY },
      { id: 'c2', name: 'Transaction velocity rules', type: 'Detective', category: 'AML', status: 'Effective', lastTested: now - 10 * DAY },
      { id: 'c3', name: 'Two-factor authentication option', type: 'Preventive', category: 'PECA', status: 'Partially effective', lastTested: now - 35 * DAY },
      { id: 'c4', name: 'Role-based access control', type: 'Preventive', category: 'PECA', status: 'Effective', lastTested: now - 15 * DAY },
      { id: 'c5', name: 'Audit trail on admin actions', type: 'Detective', category: 'PDP', status: 'Effective', lastTested: now - 8 * DAY },
      { id: 'c6', name: 'Consent capture and withdrawal', type: 'Preventive', category: 'PDP', status: 'Partially effective', lastTested: now - 50 * DAY },
      { id: 'c7', name: 'Daily settlement reconciliation', type: 'Detective', category: 'PS&EFT', status: 'Not tested', lastTested: 0 }
    ],
    tests: [
      { id: 'te1', name: 'AML rule back-test on seed transactions', frequency: 'Monthly', owner: 'Usman Farooq', result: 'Pass', date: now - 10 * DAY },
      { id: 'te2', name: 'Access review of admin accounts', frequency: 'Quarterly', owner: 'Ayesha Malik', result: 'Pass with findings', date: now - 40 * DAY },
      { id: 'te3', name: 'Password policy and lockout test', frequency: 'Quarterly', owner: 'Ayesha Malik', result: 'Pass', date: now - 40 * DAY },
      { id: 'te4', name: 'Data deletion request dry run', frequency: 'Half-yearly', owner: 'Rabia Siddiqui', result: 'Fail', date: now - 60 * DAY }
    ],
    training: [
      { id: 'tr1', person: 'Usman Farooq', course: 'AML / CFT fundamentals', date: now - 45 * DAY, status: 'Completed', score: 92 },
      { id: 'tr2', person: 'Rabia Siddiqui', course: 'Handling personal data requests', date: now - 30 * DAY, status: 'Completed', score: 85 },
      { id: 'tr3', person: 'Ayesha Malik', course: 'Incident response tabletop', date: now - 20 * DAY, status: 'Completed', score: 88 },
      { id: 'tr4', person: 'Rabia Siddiqui', course: 'Phishing awareness', date: now + 10 * DAY, status: 'Scheduled', score: 0 },
      { id: 'tr5', person: 'Usman Farooq', course: 'Suspicious transaction reporting (internal)', date: now - 100 * DAY, status: 'Overdue', score: 0 }
    ],
    reports: [{ id: 'br1', title: 'Q3 Board Risk Report', period: 'Q3 2026', created: now - 80 * DAY, by: 'Mohammad Daniyal', summary: 'Overall posture: moderate. Priority: onboarding data quality.' }],
    smeda: [1, 2, 3, 4].map(i => ({ id: 'sm' + i, name: '', url: '', description: '', verified: false }))
  }

  return {
    users, txs, invoices, requests, settlements, refunds: [
      { id: 'rf1', txId: 't_6', reason: 'Damaged cartons in part of the lot', amount: 20000, by: 'u_ali', against: 'u_bilal', status: 'pending', created: now - DAY }
    ], disputes: [
      { id: 'd1', txId: 't_9', raisedBy: 'u_hamza', against: 'u_ali', reason: 'Goods not as described', status: 'open', resolution: '', created: now - 2 * DAY, assignee: '' }
    ], products, orders, carts: { u_hamza: [{ pid: 'p3', qty: 10 }] }, convos, kyc, alerts,
    audit: [
      { id: 'au1', at: now - 5 * DAY, actor: 'Ayesha Malik', action: 'Platform settings updated', detail: 'High-value alert threshold set to PKR 500,000' },
      { id: 'au2', at: now - 2 * DAY, actor: 'Usman Farooq', action: 'KYC approved', detail: 'Bilal Wholesale' },
      { id: 'au3', at: now - DAY, actor: 'System', action: 'AML alert created', detail: 'Multiple small transactions → Sana Textiles' }
    ],
    incidents, consents: {}, dataReqs: [
      { id: 'dr1', userId: 'u_hamza', type: 'Access', detail: 'Copy of all personal data held', status: 'pending', created: now - 4 * DAY, response: '' }
    ],
    sessions: [], logins: [], secAlerts: [
      { id: 'sa1', userId: 'all', text: 'New device login detected for a merchant account', at: now - 2 * DAY, level: 'info' },
      { id: 'sa2', userId: 'all', text: 'Password last changed more than 90 days ago', at: now - DAY, level: 'warning' }
    ], tickets: [
      { id: 'tk1', userId: 'u_hamza', subject: 'Top-up not reflected', body: 'I added PKR 50,000 yesterday but the balance did not change.', status: 'open', priority: 'normal', created: now - DAY, replies: [] },
      { id: 'tk2', userId: 'u_ali', subject: 'How do I change my settlement bank?', body: 'Need to update the bank account for payouts.', status: 'resolved', priority: 'low', created: now - 8 * DAY, replies: [{ by: 'Rabia Siddiqui', text: 'Please resubmit your bank details through KYC. We will verify within 1 business day.', at: now - 7 * DAY }] }
    ], risks, notifications: [],
    settings: { highValue: 500000, smallTxAmount: 5000, smallTxCount: 4, perTxLimit: 1000000, dailyLimit: 2500000, unverifiedPerTx: 50000, unverifiedDaily: 100000, retentionMonths: 60, maintenance: false },
    cro
  }
}
export const CATEGORIES = ['Textiles', 'Raw Materials', 'Packaging', 'Electronics', 'Food & Grocery', 'Machinery']

export const DEMO_ACCOUNTS = [
  ['Ayesha Malik', 'Super Admin', 'admin@veripay.demo'], ['Usman Farooq', 'Compliance Officer', 'compliance@veripay.demo'],
  ['Mohammad Daniyal', 'Chief Risk Officer', 'cro@veripay.demo'], ['Ali Traders', 'Merchant', 'ali@alitraders.demo'],
  ['Bilal Wholesale', 'Merchant', 'bilal@bilalwholesale.demo'], ['Sana Textiles', 'Merchant', 'sana@sanatextiles.demo'],
  ['Hamza Khan', 'Buyer', 'buyer@veripay.demo'], ['Rabia Siddiqui', 'Support Staff', 'support@veripay.demo']
].map(([name, role, email]) => ({ name, role, email, password: 'Demo@1234' }))

/** Empty database used in server mode: real data is loaded from the API instead. */
export function emptyDB(): DB {
  const d = makeSeed()
  for (const k of ['users', 'txs', 'invoices', 'requests', 'settlements', 'refunds', 'disputes', 'products', 'orders', 'convos', 'kyc', 'alerts', 'audit', 'incidents', 'dataReqs', 'sessions', 'logins', 'secAlerts', 'tickets', 'risks', 'notifications'] as const) (d as any)[k] = []
  d.carts = {}; d.consents = {}
  for (const k of ['appetite', 'ownership', 'controls', 'tests', 'training', 'reports'] as const) (d.cro as any)[k] = []
  return d
}
