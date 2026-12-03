import { useEffect, useState } from 'react'
import { CalendarPlus, ChevronRight } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { formatDate } from '../domain/time'
import { loadBookings } from './api'
import { useBookingAuth } from './BookingContext'
import { BookingStatusBadge } from './BookingStatusBadge'
import type { Booking } from './types'
import { slotLabel } from './types'

export function BookingsScreen() {
  const { user, loading } = useBookingAuth()
  const [bookings, setBookings] = useState<Booking[]>([])
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!user) return
    let active = true
    loadBookings(user.id)
      .then((next) => {
        if (active) {
          setBookings(next)
          setReady(true)
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : String(reason))
          setReady(true)
        }
      })
    return () => {
      active = false
    }
  }, [user])

  if (loading) return <div className="booking-loading">Loading your bookings…</div>
  if (!user) return <Navigate replace to="/book/login" />
  if (!ready) return <div className="booking-loading">Loading your bookings…</div>

  return (
    <div className="booking-stack">
      <section className="booking-page-heading">
        <div>
          <p className="eyebrow">My bookings</p>
          <h1>Bookings</h1>
          <p className="muted">Every request, confirmation and change request in one place.</p>
        </div>
        <Link className="button button--ghost button--small" to="/book/calendar">
          <CalendarPlus size={15} aria-hidden="true" />
          New booking
        </Link>
      </section>

      {error ? <div className="inline-error">{error}</div> : null}

      {bookings.length === 0 ? (
        <section className="panel booking-callout">
          <h2>No bookings yet</h2>
          <p className="muted">Reserve a pickup slot and the slaughterhouse will call you.</p>
          <Link className="button button--primary" to="/book/calendar">
            Book a batch
          </Link>
        </section>
      ) : (
        <div className="booking-list">
          {bookings.map((booking) => (
            <Link className="panel booking-row" key={booking.id} to={`/book/bookings/${booking.id}`}>
              <div className="booking-row__main">
                <div className="booking-row__head">
                  <strong>{booking.reference}</strong>
                  <BookingStatusBadge
                    changeRequest={booking.changeRequest}
                    status={booking.status}
                  />
                </div>
                <span className="muted">
                  {formatDate(booking.bookingDate)} · {slotLabel(booking.slot)} ·{' '}
                  {booking.animalKind} · {booking.headCount} head
                </span>
                {booking.batchNumber ? (
                  <span className="booking-row__batch">{booking.batchNumber}</span>
                ) : null}
              </div>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
