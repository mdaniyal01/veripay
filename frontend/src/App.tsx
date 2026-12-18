import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { Forgot, Login, Signup, Verify } from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Wallet from './pages/Wallet'
import Payments, { PayPage } from './pages/Payments'
import Invoices from './pages/Invoices'
import Transactions from './pages/Transactions'
import Settlements from './pages/Settlements'
import Disputes from './pages/Disputes'
import Analytics from './pages/Analytics'
import Marketplace, { Cart, ProductPage } from './pages/Marketplace'
import MyStore from './pages/Store'
import Orders from './pages/Orders'
import Messages from './pages/Messages'
import Kyc from './pages/Kyc'
import { Aml, DataRequests, KycReview } from './pages/Compliance'
import { Privacy, Profile, Security } from './pages/Account'
import { Audit, Moderation, Settings, Support, Users, Wallets } from './pages/Admin'
import Cro from './pages/Cro'
import Reports from './pages/Reports'
import { useStore } from './lib/store'

export default function App() {
  const { ready } = useStore()
  if (!ready) return <div className="h-full grid place-items-center text-sm text-muted">Loading…</div>
  return (
    <Routes>
      <Route path="/login" element={<Login />} /><Route path="/signup" element={<Signup />} /><Route path="/verify" element={<Verify />} /><Route path="/forgot" element={<Forgot />} />
      <Route element={<Layout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/wallet" element={<Wallet />} /><Route path="/payments" element={<Payments />} /><Route path="/pay/:code" element={<PayPage />} />
        <Route path="/invoices" element={<Invoices />} /><Route path="/transactions" element={<Transactions />} /><Route path="/settlements" element={<Settlements />} />
        <Route path="/disputes" element={<Disputes />} /><Route path="/analytics" element={<Analytics />} />
        <Route path="/marketplace" element={<Marketplace />} /><Route path="/product/:id" element={<ProductPage />} /><Route path="/cart" element={<Cart />} />
        <Route path="/my-store" element={<MyStore />} /><Route path="/orders" element={<Orders />} /><Route path="/messages" element={<Messages />} />
        <Route path="/kyc" element={<Kyc />} /><Route path="/kyc-review" element={<KycReview />} /><Route path="/aml" element={<Aml />} /><Route path="/data-requests" element={<DataRequests />} />
        <Route path="/cro" element={<Cro />} />
        <Route path="/users" element={<Users />} /><Route path="/wallets" element={<Wallets />} /><Route path="/moderation" element={<Moderation />} /><Route path="/support" element={<Support />} />
        <Route path="/reports" element={<Reports />} /><Route path="/audit" element={<Audit />} /><Route path="/settings" element={<Settings />} />
        <Route path="/privacy" element={<Privacy />} /><Route path="/security" element={<Security />} /><Route path="/profile" element={<Profile />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
