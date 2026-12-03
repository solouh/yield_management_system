import { LayoutList, Moon, Sun, UserRound } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { Owner } from '../domain/types'
import type { ResolvedTheme, ThemePreference } from '../theme/theme'

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

interface AppShellProps {
  owner: Owner
  resolvedTheme: ResolvedTheme
  onThemeChange: (preference: ThemePreference) => void
  children: ReactNode
}

export function AppShell({
  owner,
  resolvedTheme,
  onThemeChange,
  children,
}: AppShellProps) {
  const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark'

  return (
    <div className="app-shell">
      <aside className="rail">
        <div className="rail__brand">
          <span className="brand-mark brand-mark--logo" aria-hidden="true">
            <img alt="" src="/brand/badge.png" />
          </span>
          <span className="brand-lockup__text">
            <strong>YieldTrack</strong>
            <span>Owner</span>
          </span>
        </div>

        <p className="rail__section">Workspace</p>
        <nav className="rail__nav" aria-label="Main">
          <NavLink className="rail__link" end to="/">
            <LayoutList size={18} aria-hidden="true" />
            My batches
          </NavLink>
          <NavLink className="rail__link" to="/account">
            <UserRound size={18} aria-hidden="true" />
            Account
          </NavLink>
        </nav>

        <div className="rail__spacer" />

        <div className="rail__meta">
          <span className="rail__pill">Preview data</span>
          <button
            className="rail__theme"
            onClick={() => onThemeChange(nextTheme)}
            type="button"
          >
            {resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            {resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>

        <NavLink className="rail__owner" to="/account">
          <span className="avatar" aria-hidden="true">
            {initials(owner.name)}
          </span>
          <span>
            <strong>{owner.name}</strong>
            <span className="rail__owner-sub">Batch owner</span>
          </span>
        </NavLink>
      </aside>

      <div className="app-body">
        <header className="mobile-top">
          <div className="brand-lockup">
            <span className="brand-mark brand-mark--logo" aria-hidden="true">
              <img alt="" src="/brand/badge.png" />
            </span>
            <span className="brand-lockup__text">
              <strong>YieldTrack</strong>
              <span>Owner</span>
            </span>
          </div>

          <div className="mobile-top__actions">
            <button
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="icon-button"
              onClick={() => onThemeChange(nextTheme)}
              type="button"
            >
              {resolvedTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <NavLink aria-label="Account" className="avatar avatar--small" to="/account">
              {initials(owner.name)}
            </NavLink>
          </div>
        </header>

        <main className="app-main">{children}</main>

        <nav className="bottom-nav" aria-label="Main">
          <NavLink className="bottom-nav__link" end to="/">
            <LayoutList size={20} aria-hidden="true" />
            Batches
          </NavLink>
          <NavLink className="bottom-nav__link" to="/account">
            <UserRound size={20} aria-hidden="true" />
            Account
          </NavLink>
        </nav>
      </div>
    </div>
  )
}
