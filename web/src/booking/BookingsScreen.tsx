import { useEffect, useState } from 'react'
import { CalendarPlus, ChevronRight } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { formatDate } from '../domain/time'
import { loadBookings } from './api'
import { useBookingAuth } from './BookingContext'
import { BookingStatusBadge } from './BookingStatusBadge'
import type { Booking } from './types'
import { slotLabel } from './types'

export function BookingsScreen() {
  const { user, loading } = useBookingAuth()
  const navigate = useNavigate()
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
        <section className="panel booking-table-card">
          <div className="booking-table-scroll">
            <table className="booking-table">
              <caption className="sr-only">Your bookings</caption>
              <thead>
                <tr>
                  <th scope="col">Booking</th>
                  <th scope="col">Date</th>
                  <th scope="col">Animal</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr
                    className="booking-table__row"
                    key={booking.id}
                    onClick={() => navigate(`/book/bookings/${booking.id}`)}
                  >
                    <td>
                      <Link
                        className="booking-table__reference"
                        onClick={(event) => event.stopPropagation()}
                        to={`/book/bookings/${booking.id}`}
                      >
                        {booking.reference}
                      </Link>
                      {booking.batchNumber ? (
                        <span className="booking-table__batch">{booking.batchNumber}</span>
                      ) : null}
                    </td>
                    <td>
                      <span className="booking-table__strong">{formatDate(booking.bookingDate)}</span>
                      <span className="booking-table__sub">{slotLabel(booking.slot)}</span>
                    </td>
                    <td>
                      <span className="booking-table__strong">{booking.animalKind}</span>
                      <span className="booking-table__sub">{booking.headCount} head</span>
                    </td>
                    <td>
                      <BookingStatusBadge
                        changeRequest={booking.changeRequest}
                        status={booking.status}
                      />
                    </td>
                    <td className="booking-table__chevron" aria-hidden="true">
                      <ChevronRight size={17} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
