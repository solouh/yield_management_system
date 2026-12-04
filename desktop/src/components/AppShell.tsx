import { useEffect, useRef, useState } from 'react'
import {
  BarChart3,
  CalendarCheck,
  ChevronDown,
  Database,
  History,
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
  {
    to: '/',
    label: 'Dashboard',
    icon: LayoutDashboard,
    end: true,
    roles: ['admin', 'supervisor'] as const,
  },
  { to: '/batches', label: 'Batches', icon: Layers3, end: false, roles: ['admin', 'supervisor', 'booking'] as const },
  { to: '/bookings', label: 'Bookings', icon: CalendarCheck, end: false, roles: ['admin', 'booking'] as const },
  { to: '/arrivals', label: 'Arrivals', icon: Inbox, end: false, roles: ['admin', 'supervisor', 'booking'] as const },
  { to: '/owners', label: 'Owners', icon: Users, end: false, roles: ['admin', 'supervisor'] as const },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, end: false, roles: ['admin', 'supervisor'] as const },
  { to: '/activity', label: 'Activity', icon: History, end: false, roles: ['admin'] as const },
]

const ROLE_LABEL: Record<SessionUser['role'], string> = {
  admin: 'Admin',
  supervisor: 'Supervisor',
  booking: 'Booking officer',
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
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark'
  const navItems = NAV_ITEMS.filter((item) => (item.roles as readonly string[]).includes(session.role))
  const canManage = session.role === 'admin'

  useEffect(() => {
    if (!menuOpen) return

    function closeOnOutside(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }

    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [menuOpen])

  function closeMenu() {
    setMenuOpen(false)
  }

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

        {isPreview ? (
          <div className="rail__meta">
            <span className="rail__pill">Preview data</span>
          </div>
        ) : null}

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
        <header className="app-topbar">
          <div className="app-topbar__context">
            {isPreview ? <span className="rail__pill">Preview data</span> : null}
          </div>
          <div className="app-topbar__actions">
            <button
              aria-label={`Switch to ${nextTheme} mode`}
              className="topbar-icon"
              onClick={() => onThemeChange(nextTheme)}
              title={`Switch to ${nextTheme} mode`}
              type="button"
            >
              {resolvedTheme === 'dark' ? (
                <Sun size={17} aria-hidden="true" />
              ) : (
                <Moon size={17} aria-hidden="true" />
              )}
            </button>

            <div className="profile" ref={menuRef}>
              <button
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="profile__trigger"
                onClick={() => setMenuOpen((open) => !open)}
                type="button"
              >
                <span className="profile__avatar" aria-hidden="true">
                  {initials(session.displayName)}
                </span>
                <span className="profile__text">
                  <strong>{session.displayName}</strong>
                  <span>{ROLE_LABEL[session.role]}</span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={menuOpen ? 'profile__chevron profile__chevron--open' : 'profile__chevron'}
                  size={15}
                />
              </button>

              {menuOpen ? (
                <div className="profile__menu" role="menu">
                  <div className="profile__menu-head">
                    <strong>{session.displayName}</strong>
                    <span>
                      {ROLE_LABEL[session.role]} · local account
                    </span>
                  </div>

                  {canManage ? (
                    <>
                      <NavLink
                        className="profile__item"
                        onClick={closeMenu}
                        role="menuitem"
                        to="/users"
                      >
                        <UserCog size={15} aria-hidden="true" />
                        Users
                      </NavLink>
                      <NavLink
                        className="profile__item"
                        onClick={closeMenu}
                        role="menuitem"
                        to="/settings"
                      >
                        <Settings size={15} aria-hidden="true" />
                        Settings
                      </NavLink>
                      <div className="profile__divider" role="separator" />
                    </>
                  ) : null}

                  <button
                    className="profile__item profile__item--danger"
                    onClick={() => {
                      closeMenu()
                      onLogout()
                    }}
                    role="menuitem"
                    type="button"
                  >
                    <LogOut size={15} aria-hidden="true" />
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="app-main">{children}</main>
      </div>
    </div>
  )
}
