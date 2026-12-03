import { useEffect, useState } from 'react'
import { CalendarDays, CheckCircle2, PhoneCall, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { loadBookings, loadProfile, profileIsComplete } from './api'
import { useBookingAuth } from './BookingContext'
import { BookingStatusBadge } from './BookingStatusBadge'
import { formatDate } from '../domain/time'
import type { Booking, OwnerProfile } from './types'
import { slotLabel } from './types'

function nextBooking(bookings: Booking[]): Booking | null {
  const active = bookings
    .filter((booking) => booking.status === 'requested' || booking.status === 'confirmed')
    .sort((a, b) => `${a.bookingDate}-${a.slot}`.localeCompare(`${b.bookingDate}-${b.slot}`))
  return active[0] ?? null
}

export function BookingHomeScreen() {
  const { user, loading } = useBookingAuth()
  const [profile, setProfile] = useState<OwnerProfile | null>(null)
  const [bookings, setBookings] = useState<Booking[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!user) {
      setProfile(null)
      setBookings([])
      setReady(true)
      return
    }
    let active = true
    Promise.all([loadProfile(user.id), loadBookings(user.id)])
      .then(([nextProfile, nextBookings]) => {
        if (active) {
          setProfile(nextProfile)
          setBookings(nextBookings)
          setReady(true)
        }
      })
      .catch(() => {
        if (active) setReady(true)
      })
    return () => {
      active = false
    }
  }, [user])

  if (loading) {
    return <div className="booking-loading">Loading your owner account…</div>
  }

  if (!user) {
    return (
      <div className="booking-stack">
        <section className="booking-hero">
          <p className="eyebrow">Owner booking</p>
          <h1>Book your slaughter batch before the truck leaves the farm.</h1>
          <p>
            Pick a day and time, register your farm and contact details, and wait for the
            slaughterhouse to call and confirm. Two batches per day.
          </p>
          <div className="booking-hero__actions">
            <Link className="button button--primary" to="/book/signup">
              Create owner account
            </Link>
            <Link className="button button--ghost" to="/book/login">
              Sign in
            </Link>
          </div>
        </section>

        <section className="booking-feature-grid">
          <article className="panel">
            <CalendarDays size={18} aria-hidden="true" />
            <strong>Live calendar</strong>
            <span className="muted">Booked days show dots. Full days are closed.</span>
          </article>
          <article className="panel">
            <PhoneCall size={18} aria-hidden="true" />
            <strong>Call to confirm</strong>
            <span className="muted">The slaughterhouse calls before the pickup is confirmed.</span>
          </article>
          <article className="panel">
            <UserRound size={18} aria-hidden="true" />
            <strong>Your farm profile</strong>
            <span className="muted">Contact, address and map pin are required to book.</span>
          </article>
        </section>
      </div>
    )
  }

  if (!ready) {
    return <div className="booking-loading">Loading your bookings…</div>
  }

  if (!profileIsComplete(profile)) {
    return (
      <div className="booking-stack">
        <section className="panel booking-callout">
          <p className="eyebrow">One step before booking</p>
          <h1>Complete your farm profile</h1>
          <p className="muted">
            Add the farm name, contact person, phone, email, pickup address and map pin. The
            slaughterhouse needs these before it can confirm a pickup.
          </p>
          <Link className="button button--primary" to="/book/profile">
            Complete profile
          </Link>
        </section>
      </div>
    )
  }

  const upcoming = nextBooking(bookings)

  return (
    <div className="booking-stack booking-home">
      <section className="booking-greeting">
        <div>
          <p className="eyebrow">Owner account</p>
          <h1>{profile?.farmName}</h1>
          <p className="muted">
            {profile?.contactName} · {profile?.phone}
          </p>
        </div>
        <CheckCircle2 size={28} aria-hidden="true" />
      </section>

      {upcoming ? (
        <section className="panel booking-next">
          <div className="panel__heading">
            <h2>Next booking</h2>
            <BookingStatusBadge changeRequest={upcoming.changeRequest} status={upcoming.status} />
          </div>
          <p className="booking-reference">{upcoming.reference}</p>
          <div className="booking-facts">
            <span>
              <strong>{formatDate(upcoming.bookingDate)}</strong>
              {slotLabel(upcoming.slot)}
            </span>
            <span>
              <strong>{upcoming.animalKind}</strong>
              {upcoming.headCount} head
            </span>
            {upcoming.batchNumber ? (
              <span>
                <strong>{upcoming.batchNumber}</strong>
                Batch number
              </span>
            ) : null}
          </div>
          <p className="muted">
            {upcoming.status === 'requested'
              ? 'The slaughterhouse will call you to confirm this booking.'
              : 'Confirmed. The pickup truck is scheduled for this slot.'}
          </p>
          <div className="booking-actions">
            <Link className="button button--primary" to={`/book/bookings/${upcoming.id}`}>
              Open booking
            </Link>
            <Link className="button button--ghost" to="/book/bookings">
              All bookings
            </Link>
          </div>
        </section>
      ) : (
        <section className="panel booking-callout">
          <h2>No active booking</h2>
          <p className="muted">Choose an open day and time to reserve the next pickup.</p>
          <Link className="button button--primary" to="/book/calendar">
            Book a batch
          </Link>
        </section>
      )}

      <section className="booking-quick-grid">
        <Link className="panel" to="/book/calendar">
          <CalendarDays size={18} aria-hidden="true" />
          <strong>Book a batch</strong>
          <span className="muted">See the calendar and open slots.</span>
        </Link>
        <Link className="panel" to="/book/bookings">
          <PhoneCall size={18} aria-hidden="true" />
          <strong>My bookings</strong>
          <span className="muted">Status, cancellation and move requests.</span>
        </Link>
      </section>
    </div>
  )
}
