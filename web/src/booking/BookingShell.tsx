import { CalendarDays, ClipboardList, Download, Home, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useBookingAuth } from './BookingContext'
import { useInstallPrompt } from './useInstallPrompt'

export function BookingShell({ children }: { children: ReactNode }) {
  const { session, loading } = useBookingAuth()
  const { canInstall, install } = useInstallPrompt()

  return (
    <div className="booking-page">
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

        {session && !loading ? (
          <nav className="booking-topnav" aria-label="Owner app">
            <NavLink end to="/book">
              Home
            </NavLink>
            <NavLink to="/book/calendar">Book</NavLink>
            <NavLink to="/book/bookings">Bookings</NavLink>
            <NavLink to="/book/profile">Profile</NavLink>
          </nav>
        ) : null}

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
  )
}
