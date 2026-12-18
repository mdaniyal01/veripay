export type Role = 'super_admin' | 'compliance' | 'cro' | 'merchant' | 'buyer' | 'support'
export type Row = Record<string, any>
export interface User {
  id: string; name: string; email: string; password: string; role: Role
  business?: string; city?: string; balance: number; status: 'active' | 'suspended'
  kyc: 'not_submitted' | 'under_review' | 'verified' | 'rejected'
  twoFA: boolean; emailVerified: boolean; created: number; phone?: string
}
export interface DB {
  users: User[]; txs: Row[]; invoices: Row[]; requests: Row[]; settlements: Row[]
  refunds: Row[]; disputes: Row[]; products: Row[]; orders: Row[]
  carts: Record<string, { pid: string; qty: number }[]>
  convos: Row[]; kyc: Row[]; alerts: Row[]; audit: Row[]; incidents: Row[]
  consents: Record<string, Record<string, boolean>>; dataReqs: Row[]
  sessions: Row[]; logins: Row[]; secAlerts: Row[]; tickets: Row[]
  risks: Row[]; notifications: Row[]
  settings: Row
  cro: { appetite: Row[]; ownership: Row[]; controls: Row[]; tests: Row[]; training: Row[]; reports: Row[]; smeda: Row[] }
}
export type Result = { ok: boolean; msg?: string; data?: any; error?: string }
