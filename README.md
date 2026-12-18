# VeriPay EMI

> **DEMO ENVIRONMENT – NO REAL MONEY OR FINANCIAL TRANSACTIONS**

A university (Business Law final project, ITU Lahore) prototype of a Pakistani B2B payment gateway and
Electronic Money Institution concept, with marketplace, messaging, KYC, AML monitoring, data protection and a CRO risk control center.
Not a licensed service. No SBP/SECP approval, no real Raast/1LINK integration, no real STR filing.

## Structure

| Folder | Stack |
|---|---|
| `frontend/` | React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide |
| `backend/`  | Node.js, Express, Mongoose (MongoDB), JWT, bcrypt, helmet, rate limiting |

## Run the frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

The frontend is self-contained: all demo data is seeded and persisted in the browser (`localStorage`),
so it works without the backend. *Settings → Reset demo data* restores the sample set.

### Demo accounts (password `Demo@1234`)

| Role | Email |
|---|---|
| Super Admin | admin@veripay.demo |
| Compliance Officer | compliance@veripay.demo |
| Chief Risk Officer | cro@veripay.demo |
| Merchant | ali@alitraders.demo, bilal@bilalwholesale.demo, sana@sanatextiles.demo |
| Buyer | buyer@veripay.demo |
| Support Staff | support@veripay.demo |

Email verification code and 2FA code in the demo are always `123456`.

## Run the backend

```bash
cd backend
cp .env.example .env     # fill MONGODB_URI and JWT_SECRET
npm install
npm run seed             # loads demo data into MongoDB
npm run dev              # http://localhost:4000/api/health
```

Collections: User, Transaction, Invoice, PaymentRequest, Settlement, Refund, Dispute, Product, Order,
Conversation, Kyc, AmlAlert, AuditLog, Incident, Risk, Ticket, Setting.

## Deploy on Vercel (two projects from one repo)

1. **Frontend:** New Project → import this repo → *Root Directory* `frontend` → Framework *Vite*. `vercel.json` handles SPA routing.
2. **Backend:** New Project → same repo → *Root Directory* `backend`. Add env vars `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (the frontend URL). `api/index.js` exposes the Express app as a serverless function.
3. In MongoDB Atlas, allow network access from Vercel (0.0.0.0/0 for a demo).

## Modules

Auth and roles · Merchant dashboard · Wallet (simulated) · Payment requests, links, invoices, settlements, refunds, disputes ·
Marketplace, cart, orders, seller store · Buyer–seller messaging with report/block · KYC and review ·
AML rules (high value, repeated small payments, unverified party), risk scores, case notes, internal STR drafts ·
Privacy, consent, data requests, sessions, security incidents, audit logs · Admin panel ·
**CRO Control Center**: policy & appetite, ownership, risk register, controls, testing, incidents, training, board report, heatmap, SME classification tool.

SME thresholds shown (Micro up to PKR 30M, Small 30–400M, Medium 400M–2B) are the project-brief reference values, not verified legal advice.
The four SMEDA resource slots are intentionally empty until verified against SMEDA's own site.
