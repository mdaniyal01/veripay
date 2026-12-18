import { useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, Navigate, Link } from 'react-router-dom'
import { Menu, Bell, LogOut, X, UserCircle } from 'lucide-react'
import { useStore } from '../lib/store'
import { NAV, canSee } from '../lib/permissions'
import { ROLE_LABEL, dtt } from '../lib/utils'
import { DemoBanner, Logo, Toasts } from './ui'
import { unread } from '../lib/ops'
import { apiMode } from '../lib/api'

const CONNECTED = ['/dashboard', '/wallet', '/payments', '/pay', '/invoices', '/transactions', '/settlements']

export default function Layout() {
  const { me, db, logout, act } = useStore()
  const loc = useLocation(); const [open, setOpen] = useState(false); const [bell, setBell] = useState(false)
  if (!me) return <Navigate to="/login" state={{ next: loc.pathname }} replace />
  if (!canSee(me.role, loc.pathname)) return <Navigate to="/dashboard" replace />
  const items = NAV.filter(n => n.roles.includes(me.role))
  const groups = useMemo(() => [...new Set(items.map(i => i.group))], [me.role])
  const notes = db.notifications.filter(n => n.userId === me.id)
  const unreadN = notes.filter(n => !n.read).length
  const msgBadge = db.convos.filter(c => c.members.includes(me.id)).reduce((a, c) => a + unread(c, me.id), 0)
  const cartN = (db.carts[me.id] || []).length

  const nav = (
    <nav className="px-3 pb-6 overflow-y-auto flex-1" aria-label="Main">
      {groups.map(g => (
        <div key={g} className="mt-4">
          <div className="px-3 mb-1 text-[11px] text-white/45">{g}</div>
          {items.filter(i => i.group === g).map(i => (
            <NavLink key={i.to} to={i.to} onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-2.5 px-3 py-2 rounded-md text-sm ${isActive ? 'bg-white/12 text-white' : 'text-white/70 hover:bg-white/8 hover:text-white'}`}>
              <i.icon size={17} /><span className="flex-1">{i.label}</span>
              {i.to === '/messages' && msgBadge > 0 && <span className="text-[10px] bg-teal rounded-full px-1.5">{msgBadge}</span>}
              {i.to === '/cart' && cartN > 0 && <span className="text-[10px] bg-teal rounded-full px-1.5">{cartN}</span>}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  )
  return (
    <div className="h-full flex flex-col">
      <DemoBanner />
      <div className="flex-1 flex min-h-0">
        <aside className="hidden lg:flex w-64 shrink-0 bg-navy flex-col"><div className="p-4"><Logo light /></div>{nav}</aside>
        {open && <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} /><aside className="relative w-72 h-full bg-navy flex flex-col"><div className="p-4 flex justify-between"><Logo light /><button aria-label="Close menu" onClick={() => setOpen(false)}><X className="text-white" /></button></div>{nav}</aside></div>}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-white border-b border-line flex items-center gap-3 px-4 shrink-0">
            <button className="lg:hidden p-1.5 -ml-1" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={20} /></button>
            <div className="text-sm text-muted hidden sm:block">{ROLE_LABEL[me.role]}{me.business ? ` · ${me.business}` : ''}</div>
            <div className="ml-auto flex items-center gap-1 relative">
              <button className="relative p-2 rounded hover:bg-canvas" aria-label="Notifications" onClick={() => setBell(!bell)}><Bell size={18} />{unreadN > 0 && <span className="absolute top-1 right-1 bg-teal text-white text-[9px] rounded-full min-w-[15px] h-[15px] grid place-items-center">{unreadN}</span>}</button>
              {bell && (
                <div className="absolute right-0 top-11 w-80 max-w-[90vw] card shadow-xl z-30 pop">
                  <div className="flex justify-between items-center px-4 py-2.5 border-b border-line"><h2>Notifications</h2><button className="text-xs text-teal" onClick={() => act(d => { d.notifications.forEach(n => n.userId === me.id && (n.read = true)); return { ok: true } })}>Mark all read</button></div>
                  <div className="max-h-80 overflow-auto">{notes.slice(0, 12).map(n => <div key={n.id} className={`px-4 py-2.5 text-sm border-b border-line last:border-0 ${n.read ? '' : 'bg-teal-50'}`}>{n.text}<div className="text-[11px] text-muted">{dtt(n.at)}</div></div>)}{!notes.length && <div className="p-6 text-sm text-center text-muted">You are all caught up.</div>}</div>
                </div>
              )}
              <Link to="/profile" className="flex items-center gap-2 pl-2 pr-1 py-1 rounded hover:bg-canvas"><UserCircle size={22} className="text-navy" /><span className="text-sm hidden sm:inline">{me.name}</span></Link>
              <button className="p-2 rounded hover:bg-canvas" aria-label="Sign out" onClick={logout}><LogOut size={18} /></button>
            </div>
          </header>
          <main className="flex-1 overflow-auto p-4 sm:p-6" onClick={() => bell && setBell(false)}><div className="max-w-7xl mx-auto">{apiMode && !CONNECTED.includes('/' + loc.pathname.split('/')[1]) ? <div className="card p-8 text-center max-w-lg mx-auto mt-10"><h1>Not connected to the server yet</h1><p className="text-sm text-muted mt-2">This module still runs only in the local demo build. It is being moved to the server step by step.</p><Link to="/dashboard" className="btn-primary mt-5">Back to dashboard</Link></div> : <Outlet />}</div></main>
        </div>
      </div>
      <Toasts />
    </div>
  )
}
