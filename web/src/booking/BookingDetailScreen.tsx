import { useEffect, useState } from 'react'
import { ArrowLeft, CalendarClock, Check, PhoneCall } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { formatDate } from '../domain/time'
import { BATCH_STAGES, stageLabel } from '../domain/stages'
import { loadBookingStage, loadBookings, requestBookingChange } from './api'
import { useBookingAuth } from './BookingContext'
import { BookingStatusBadge } from './BookingStatusBadge'
import { formatDayLong, todayIso } from './date'
import type { Booking, BookingStage } from './types'
import { BOOKING_SLOTS, slotLabel } from './types'

export function BookingDetailScreen() {
  const { user, loading } = useBookingAuth()
  const { bookingId } = useParams()
  const [booking, setBooking] = useState<Booking | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [mode, setMode] = useState<'cancel' | 'move' | null>(null)
  const [note, setNote] = useState('')
  const [preferredDate, setPreferredDate] = useState('')
  const [preferredSlot, setPreferredSlot] = useState(0)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState<BookingStage | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    loadBookings(user.id)
      .then((rows) => {
        if (!active) return
        const next = rows.find((row) => row.id === bookingId) ?? null
        setBooking(next)
        setReady(true)
        if (!next) setError('That booking was not found.')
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
  }, [user, bookingId])

  useEffect(() => {
    if (!booking?.id) return
    let active = true
    loadBookingStage(booking.id)
      .then((next) => {
        if (active) setStage(next)
      })
      .catch(() => {
        if (active) setStage(null)
      })
    return () => {
      active = false
    }
  }, [booking?.id])

  if (loading) return <div className="booking-loading">Loading the booking…</div>
  if (!user) return <Navigate replace to="/book/login" />
  if (!ready) return <div className="booking-loading">Loading the booking…</div>

  if (!booking) {
    return (
      <div className="booking-stack">
        <div className="inline-error">{error ?? 'That booking was not found.'}</div>
        <Link className="button button--ghost" to="/book/bookings">
          Back to bookings
        </Link>
      </div>
    )
  }

  const canRequest =
    (booking.status === 'requested' || booking.status === 'confirmed') &&
    booking.changeRequest === null

  async function submitRequest(event: React.FormEvent) {
    event.preventDefault()
    if (!mode || !booking || !user) return
    const requestMode = mode
    setBusy(true)
    setError(null)
    try {
      await requestBookingChange(
        booking.id,
        requestMode,
        note,
        requestMode === 'move' ? preferredDate : null,
        requestMode === 'move' ? preferredSlot : null,
      )
      setBooking((current) =>
        current
          ? {
              ...current,
              changeRequest: requestMode,
              changeNote: note.trim() || null,
              preferredDate: requestMode === 'move' ? preferredDate : null,
              preferredSlot: requestMode === 'move' ? preferredSlot : null,
            }
          : current,
      )
      setMessage(
        requestMode === 'cancel'
          ? 'Cancellation request sent. The slaughterhouse will call you.'
          : 'Move request sent. The slaughterhouse will call you.',
      )
      setMode(null)
      setNote('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="booking-stack">
      <Link className="back-link" to="/book/bookings">
        <ArrowLeft size={15} aria-hidden="true" />
        All bookings
      </Link>

      {error ? <div className="inline-error">{error}</div> : null}
      {message ? <div className="inline-success">{message}</div> : null}

      <div className="booking-detail-layout">
        <section className="panel booking-detail">
        <div className="booking-detail__head">
          <div>
            <p className="eyebrow">Booking</p>
            <h1>{booking.reference}</h1>
          </div>
          <BookingStatusBadge changeRequest={booking.changeRequest} status={booking.status} />
        </div>

        <div className="booking-facts">
          <span>
            <strong>{formatDate(booking.bookingDate)}</strong>
            {formatDayLong(booking.bookingDate)}
          </span>
          <span>
            <strong>{slotLabel(booking.slot)}</strong>
            Pickup window
          </span>
          <span>
            <strong>{booking.animalKind}</strong>
            {booking.headCount} head
          </span>
          {booking.batchNumber ? (
            <span>
              <strong>{booking.batchNumber}</strong>
              Batch number
            </span>
          ) : null}
        </div>

        {booking.notes ? <p className="muted">Your note: {booking.notes}</p> : null}

        {booking.status === 'requested' ? (
          <p className="booking-notice">
            <PhoneCall size={15} aria-hidden="true" />
            Awaiting the slaughterhouse call. Keep your phone reachable.
          </p>
        ) : null}

        {booking.status === 'confirmed' ? (
          <p className="booking-notice booking-notice--success">
            <CalendarClock size={15} aria-hidden="true" />
            Confirmed for {formatDate(booking.bookingDate)}, {slotLabel(booking.slot)}.
          </p>
        ) : null}

        {booking.declineNote ? (
          <p className="inline-error">Declined: {booking.declineNote}</p>
        ) : null}

        {booking.changeRequest ? (
          <p className="booking-notice booking-notice--warning">
            {booking.changeRequest === 'cancel' ? 'Cancellation' : 'Move'} request waiting for the
            slaughterhouse.
            {booking.changeNote ? ` Your note: ${booking.changeNote}` : ''}
          </p>
        ) : null}
      </section>

      <section className="panel booking-stage-panel">
        <div className="panel__heading">
          <h2>Batch progress</h2>
          <span className="muted">
            {stage ? stage.batchNumber : booking.batchNumber ?? 'Not created yet'}
          </span>
        </div>

        {stage ? (
          <>
            <ol className="booking-stage-list">
              {BATCH_STAGES.map((item) => {
                const done = stage.completedStages.includes(item.id)
                const current = stage.currentStage === item.id
                return (
                  <li
                    className={[
                      'booking-stage',
                      done ? 'booking-stage--done' : '',
                      current ? 'booking-stage--current' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    key={item.id}
                  >
                    <span className="booking-stage__dot">
                      {done ? <Check size={11} aria-hidden="true" /> : item.id + 1}
                    </span>
                    {item.label}
                  </li>
                )
              })}
            </ol>
            <p className="muted">
              Current stage: <strong>{stageLabel(stage.currentStage)}</strong>
              {stage.updatedAt ? ` · updated ${formatDate(stage.updatedAt)}` : ''}
            </p>
          </>
        ) : (
          <p className="muted">
            {booking.batchNumber
              ? 'Waiting for the first stage update from the slaughterhouse.'
              : 'The slaughterhouse creates the batch after the confirmation call.'}
          </p>
        )}

        <div className="booking-actions">
          <Link
            className="button button--ghost"
            to={`/book/calendar?kind=${encodeURIComponent(booking.animalKind)}&head=${booking.headCount}`}
          >
            Book this again
          </Link>
        </div>
      </section>
      </div>

      {canRequest ? (
        <section className="panel">
          <div className="panel__heading">
            <h2>Need to change it?</h2>
            <span className="muted">The slaughterhouse must approve</span>
          </div>
          <p className="muted">
            Bookings are binding after confirmation. Send a request and the slaughterhouse will call
            you. Nothing changes until they approve it.
          </p>
          <div className="booking-actions">
            <button className="button button--danger-ghost" onClick={() => setMode('cancel')} type="button">
              Request cancellation
            </button>
            <button className="button button--ghost" onClick={() => setMode('move')} type="button">
              Request move
            </button>
          </div>

          {mode ? (
            <form className="booking-form" onSubmit={submitRequest}>
              {mode === 'move' ? (
                <div className="booking-form__grid">
                  <label className="field">
                    <span>Preferred date</span>
                    <input
                      min={todayIso()}
                      onChange={(event) => setPreferredDate(event.target.value)}
                      required
                      type="date"
                      value={preferredDate}
                    />
                  </label>
                  <label className="field">
                    <span>Preferred time</span>
                    <select
                      onChange={(event) => setPreferredSlot(Number(event.target.value))}
                      value={preferredSlot}
                    >
                      {BOOKING_SLOTS.map((slot) => (
                        <option key={slot.value} value={slot.value}>
                          {slot.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ) : null}
              <label className="field">
                <span>Reason / note</span>
                <textarea
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Tell the slaughterhouse why."
                  rows={3}
                  value={note}
                />
              </label>
              <div className="booking-actions">
                <button className="button button--primary" disabled={busy} type="submit">
                  {busy ? 'Sending…' : 'Send request'}
                </button>
                <button
                  className="button button--ghost"
                  onClick={() => {
                    setMode(null)
                    setNote('')
                  }}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
