import { CalendarDays, ClipboardList, Download, Home, LogOut, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { signOut } from './api'
import { useBookingAuth } from './BookingContext'
import { useInstallPrompt } from './useInstallPrompt'

export function BookingShell({ children }: { children: ReactNode }) {
  const { session, user, loading } = useBookingAuth()
  const { canInstall, install } = useInstallPrompt()
  const navigate = useNavigate()

  async function logout() {
    await signOut()
    navigate('/')
  }

  return (
    <div className="booking-page">
      <aside className="booking-sidebar">
        <Link className="brand-lockup" to="/book">
          <span className="brand-mark brand-mark--logo" aria-hidden="true">
            <img alt="" src="/brand/badge.png" />
          </span>
          <span className="brand-lockup__text">
            <strong>YieldTrack</strong>
            <span>Owner booking</span>
          </span>
        </Link>

        {session ? (
          <nav className="booking-sidebar__nav" aria-label="Owner app">
            <NavLink end to="/book">
              <Home size={17} aria-hidden="true" />
              Home
            </NavLink>
            <NavLink to="/book/calendar">
              <CalendarDays size={17} aria-hidden="true" />
              Book a batch
            </NavLink>
            <NavLink to="/book/bookings">
              <ClipboardList size={17} aria-hidden="true" />
              My bookings
            </NavLink>
            <NavLink to="/book/profile">
              <UserRound size={17} aria-hidden="true" />
              Farm profile
            </NavLink>
          </nav>
        ) : null}

        <div className="booking-sidebar__spacer" />

        {canInstall ? (
          <button className="button button--ghost button--small" onClick={install} type="button">
            <Download size={14} aria-hidden="true" />
            Install app
          </button>
        ) : null}

        {session ? (
          <div className="booking-sidebar__account">
            <span className="muted">{user?.email}</span>
            <button className="button button--ghost button--small" onClick={logout} type="button">
              <LogOut size={14} aria-hidden="true" />
              Sign out
            </button>
          </div>
        ) : (
          <div className="booking-sidebar__account">
            <Link className="button button--primary button--small" to="/book/login">
              Owner sign in
            </Link>
          </div>
        )}
      </aside>

      <div className="booking-shell-main">
        <header className="booking-topbar">
          <Link className="brand-lockup" to="/book">
            <span className="brand-mark brand-mark--logo" aria-hidden="true">
              <img alt="" src="/brand/badge.png" />
            </span>
            <span className="brand-lockup__text">
              <strong>YieldTrack</strong>
              <span>Booking</span>
            </span>
          </Link>
          <span className="entry-pill">Owner app</span>
        </header>

        {canInstall ? (
          <button className="install-banner" onClick={install} type="button">
            <Download size={15} aria-hidden="true" />
            Install YieldTrack on this phone
          </button>
        ) : null}

        <main className="booking-main">{children}</main>

        {session && !loading ? (
          <nav className="booking-nav" aria-label="Owner app">
            <NavLink end to="/book">
              <Home size={18} aria-hidden="true" />
              Home
            </NavLink>
            <NavLink to="/book/calendar">
              <CalendarDays size={18} aria-hidden="true" />
              Book
            </NavLink>
            <NavLink to="/book/bookings">
              <ClipboardList size={18} aria-hidden="true" />
              Bookings
            </NavLink>
            <NavLink to="/book/profile">
              <UserRound size={18} aria-hidden="true" />
              Profile
            </NavLink>
          </nav>
        ) : null}
      </div>
    </div>
  )
}
