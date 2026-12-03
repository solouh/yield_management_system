import {
  BarChart3,
  CalendarClock,
  Database,
  Inbox,
  LayoutDashboard,
  Layers3,
  LogOut,
  Moon,
  Settings,
  Sun,
  UserCog,
  Users,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { SessionUser } from '../data/types'
import type { ResolvedTheme, ThemePreference } from '../theme'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, adminOnly: false },
  { to: '/batches', label: 'Batches', icon: Layers3, end: false, adminOnly: false },
  { to: '/arrivals', label: 'Arrivals', icon: Inbox, end: false, adminOnly: false },
  { to: '/owners', label: 'Owners', icon: Users, end: false, adminOnly: false },
  { to: '/expiry', label: 'Expiry', icon: CalendarClock, end: false, adminOnly: false },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, end: false, adminOnly: false },
  { to: '/users', label: 'Users', icon: UserCog, end: false, adminOnly: true },
  { to: '/settings', label: 'Settings', icon: Settings, end: false, adminOnly: true },
]

const ROLE_LABEL: Record<SessionUser['role'], string> = {
  admin: 'Admin',
  supervisor: 'Supervisor',
  floor: 'Floor staff',
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export function AppShell({
  resolvedTheme,
  isPreview,
  session,
  onThemeChange,
  onLogout,
  children,
}: {
  resolvedTheme: ResolvedTheme
  isPreview: boolean
  session: SessionUser
  onThemeChange: (preference: ThemePreference) => void
  onLogout: () => void
  children: ReactNode
}) {
  const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark'
  const navItems = NAV_ITEMS.filter((item) => !item.adminOnly || session.role === 'admin')

  return (
    <div className="app-shell">
      <aside className="rail">
        <div className="rail__brand">
          <span className="brand-mark brand-mark--logo" aria-hidden="true">
            <img alt="" src="/brand/badge.png" />
          </span>
          <span className="brand-lockup__text">
            <strong>YieldTrack</strong>
            <span>Slaughterhouse</span>
          </span>
        </div>

        <p className="rail__section">Workspace</p>
        <nav className="rail__nav" aria-label="Main">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink className="rail__link" end={end} key={to} to={to}>
              <Icon size={17} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="rail__spacer" />

        <div className="rail__session">
          <span className="rail__avatar" aria-hidden="true">
            {initials(session.displayName)}
          </span>
          <span className="rail__session-body">
            <strong>{session.displayName}</strong>
            <span>
              {ROLE_LABEL[session.role]} · local account
            </span>
          </span>
          <button
            aria-label="Sign out"
            className="icon-button icon-button--small"
            onClick={onLogout}
            title="Sign out"
            type="button"
          >
            <LogOut size={14} aria-hidden="true" />
          </button>
        </div>

        <div className="rail__meta">
          {isPreview ? <span className="rail__pill">Preview data</span> : null}
          <button
            className="rail__theme"
            onClick={() => onThemeChange(nextTheme)}
            type="button"
          >
            {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            {resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>

        <div className="rail__owner">
          <span className="rail__db" aria-hidden="true">
            <Database size={16} />
          </span>
          <span>
            <strong>Local database</strong>
            <span className="rail__owner-sub">SQLite · this PC</span>
          </span>
        </div>
      </aside>

      <div className="app-body">
        <main className="app-main">{children}</main>
      </div>
    </div>
  )
}
