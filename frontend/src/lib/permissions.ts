import type { Role } from './types'
import { LayoutDashboard, Wallet, Send, FileText, ListOrdered, Landmark, Scale, Store, Package, ShoppingCart, MessageSquare, ShieldCheck, Siren, Lock, KeyRound, Users, Gauge, BarChart3, ClipboardList, Settings, LifeBuoy, Boxes, Wallet2, Flag, BookOpenCheck } from 'lucide-react'

export interface NavItem { to: string; label: string; icon: any; roles: Role[]; group: string }
const ALL: Role[] = ['super_admin', 'compliance', 'cro', 'merchant', 'buyer', 'support']
export const NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ALL, group: 'Overview' },
  { to: '/wallet', label: 'Wallet', icon: Wallet, roles: ['merchant', 'buyer'], group: 'Payments' },
  { to: '/payments', label: 'Payment requests', icon: Send, roles: ['merchant', 'buyer'], group: 'Payments' },
  { to: '/invoices', label: 'Invoices', icon: FileText, roles: ['merchant', 'buyer'], group: 'Payments' },
  { to: '/transactions', label: 'Transactions', icon: ListOrdered, roles: ['merchant', 'buyer', 'super_admin', 'compliance', 'support'], group: 'Payments' },
  { to: '/settlements', label: 'Settlements', icon: Landmark, roles: ['merchant', 'super_admin'], group: 'Payments' },
  { to: '/disputes', label: 'Refunds & disputes', icon: Scale, roles: ['merchant', 'buyer', 'super_admin', 'support'], group: 'Payments' },
  { to: '/analytics', label: 'Business analytics', icon: BarChart3, roles: ['merchant'], group: 'Payments' },
  { to: '/marketplace', label: 'Marketplace', icon: Store, roles: ['merchant', 'buyer'], group: 'Commerce' },
  { to: '/cart', label: 'Cart', icon: ShoppingCart, roles: ['buyer', 'merchant'], group: 'Commerce' },
  { to: '/my-store', label: 'My store', icon: Boxes, roles: ['merchant'], group: 'Commerce' },
  { to: '/orders', label: 'Orders', icon: Package, roles: ['merchant', 'buyer'], group: 'Commerce' },
  { to: '/messages', label: 'Messages', icon: MessageSquare, roles: ['merchant', 'buyer'], group: 'Commerce' },
  { to: '/kyc', label: 'Verification (KYC)', icon: ShieldCheck, roles: ['merchant', 'buyer'], group: 'Trust' },
  { to: '/kyc-review', label: 'KYC review', icon: ShieldCheck, roles: ['super_admin', 'compliance'], group: 'Compliance' },
  { to: '/aml', label: 'AML & fraud cases', icon: Siren, roles: ['super_admin', 'compliance', 'cro'], group: 'Compliance' },
  { to: '/data-requests', label: 'Data requests', icon: BookOpenCheck, roles: ['super_admin', 'compliance', 'support'], group: 'Compliance' },
  { to: '/cro', label: 'CRO Control Center', icon: Gauge, roles: ['cro', 'super_admin'], group: 'Risk' },
  { to: '/users', label: 'Users', icon: Users, roles: ['super_admin', 'support'], group: 'Administration' },
  { to: '/wallets', label: 'Wallet monitor', icon: Wallet2, roles: ['super_admin'], group: 'Administration' },
  { to: '/moderation', label: 'Moderation', icon: Flag, roles: ['super_admin', 'support'], group: 'Administration' },
  { to: '/support', label: 'Support tickets', icon: LifeBuoy, roles: ['support', 'super_admin', 'merchant', 'buyer'], group: 'Administration' },
  { to: '/reports', label: 'Reports', icon: ClipboardList, roles: ['super_admin', 'compliance', 'cro'], group: 'Administration' },
  { to: '/audit', label: 'Audit logs', icon: ClipboardList, roles: ['super_admin', 'compliance', 'cro'], group: 'Administration' },
  { to: '/settings', label: 'Platform settings', icon: Settings, roles: ['super_admin'], group: 'Administration' },
  { to: '/privacy', label: 'Privacy & consent', icon: Lock, roles: ALL, group: 'Account' },
  { to: '/security', label: 'Security center', icon: KeyRound, roles: ALL, group: 'Account' }
]
export const canSee = (role: Role, path: string) => {
  const base = '/' + path.split('/')[1]
  if (['/profile', '/pay', '/notifications', '/product', '/store'].includes(base)) return true
  return NAV.some(n => n.to === base && n.roles.includes(role))
}
