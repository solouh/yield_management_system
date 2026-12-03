import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { formatDate } from '../domain/time'
import {
  createBooking,
  loadCalendar,
  loadProfile,
  profileIsComplete,
} from './api'
import { useBookingAuth } from './BookingContext'
import {
  addMonths,
  buildMonthCells,
  formatDayLong,
  isoDate,
  monthEnd,
  monthLabel,
  monthStart,
  todayIso,
} from './date'
import type { Booking, CalendarDay, OwnerProfile } from './types'
import { BOOKING_SLOTS, DAILY_CAPACITY } from './types'

export function BookingCalendarScreen() {
  const { user, loading } = useBookingAuth()
  const [searchParams] = useSearchParams()
  const [month, setMonth] = useState(() => monthStart(new Date()))
  const [calendar, setCalendar] = useState<CalendarDay[]>([])
  const [profile, setProfile] = useState<OwnerProfile | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null)
  const [animalKind, setAnimalKind] = useState(() => {
    const kind = searchParams.get('kind')
    return kind === 'Goat' ? 'Goat' : 'Hog'
  })
  const [headCount, setHeadCount] = useState(() => searchParams.get('head') ?? '1')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<Booking | null>(null)
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const [version, setVersion] = useState(0)

  const cells = useMemo(() => buildMonthCells(month), [month])
  const byDay = useMemo(() => {
    const map = new Map<string, CalendarDay>()
    for (const day of calendar) map.set(day.day, day)
    return map
  }, [calendar])

  useEffect(() => {
    if (!user) return
    let active = true
    setReady(false)
    const from = isoDate(monthStart(month))
    const to = isoDate(monthEnd(month))
    Promise.all([loadCalendar(from, to), loadProfile(user.id)])
      .then(([nextCalendar, nextProfile]) => {
        if (active) {
          setCalendar(nextCalendar)
          setProfile(nextProfile)
          setError(null)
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
  }, [user, month, version])

  if (loading) return <div className="booking-loading">Loading the calendar…</div>
  if (!user) return <Navigate replace to="/book/login" />
  if (!ready) return <div className="booking-loading">Loading the calendar…</div>

  const complete = profileIsComplete(profile)
  const info = selectedDate ? byDay.get(selectedDate) : undefined
  const today = todayIso()
  const nowDate = new Date()
  const slotPassed = (slot: number) =>
    selectedDate === today && nowDate.getHours() >= (slot === 0 ? 6 : 13)

  function chooseDay(iso: string) {
    setSelectedDate(iso)
    setSelectedSlot(null)
    setSuccess(null)
    setError(null)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!selectedDate || selectedSlot === null) return
    const count = Number(headCount)
    if (!Number.isFinite(count) || count < 1 || count > 500) {
      setError('Head count must be between 1 and 500.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const booking = await createBooking({
        animalKind,
        headCount: count,
        bookingDate: selectedDate,
        slot: selectedSlot,
        notes,
      })
      setSuccess(booking)
      setCalendar(await loadCalendar(isoDate(monthStart(month)), isoDate(monthEnd(month))))
      setSelectedSlot(null)
      setNotes('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="booking-stack">
      <section className="booking-page-heading">
        <div>
          <p className="eyebrow">Book a batch</p>
          <h1>Pick a day and time</h1>
          <p className="muted">Two batches per day. Full days close automatically.</p>
        </div>
      </section>

      {!complete ? (
        <div className="booking-callout booking-callout--warning">
          <strong>
            {profile
              ? 'Complete your farm profile before booking.'
              : 'Your farm profile could not be loaded.'}
          </strong>
          <Link to="/book/profile">Open profile</Link>
        </div>
      ) : null}

      {error ? (
        <div className="inline-error">
          <p>{error}</p>
          <button
            className="button button--ghost button--small"
            onClick={() => {
              setError(null)
              setReady(false)
              setVersion((value) => value + 1)
            }}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : null}

      {success ? (
        <section className="panel booking-success">
          <p className="eyebrow">Booking received</p>
          <h2>{success.reference}</h2>
          <p className="muted">
            {formatDate(success.bookingDate)} · {formatDayLong(success.bookingDate)}.{' '}
            {BOOKING_SLOTS.find((slot) => slot.value === success.slot)?.label}. The slaughterhouse
            will call you to confirm.
          </p>
          <div className="booking-actions">
            <Link className="button button--primary" to={`/book/bookings/${success.id}`}>
              Open booking
            </Link>
            <Link className="button button--ghost" to="/book/bookings">
              My bookings
            </Link>
          </div>
        </section>
      ) : null}

      <div className="booking-calendar-layout">
        <section className="panel booking-calendar">
        <div className="booking-calendar__head">
          <button
            aria-label="Previous month"
            className="icon-button"
            onClick={() => setMonth((current) => addMonths(current, -1))}
            type="button"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <strong>{monthLabel(month)}</strong>
          <button
            aria-label="Next month"
            className="icon-button"
            onClick={() => setMonth((current) => addMonths(current, 1))}
            type="button"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="booking-weekdays" aria-hidden="true">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>

        <div className="booking-month">
          {cells.map((cell) => {
            const dayInfo = byDay.get(cell.iso)
            const booked = dayInfo?.booked ?? 0
            const full = booked >= DAILY_CAPACITY
            const past = cell.iso < today
            const disabled = !cell.inMonth || full || past
            return (
              <button
                aria-label={`${formatDate(cell.iso)}${full ? ', full' : `, ${booked} booked`}`}
                className={[
                  'booking-day',
                  !cell.inMonth ? 'booking-day--outside' : '',
                  full ? 'booking-day--full' : '',
                  past ? 'booking-day--past' : '',
                  selectedDate === cell.iso ? 'booking-day--selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                disabled={disabled}
                key={cell.iso}
                onClick={() => chooseDay(cell.iso)}
                type="button"
              >
                <span>{cell.date.getDate()}</span>
                <span className="booking-dots" aria-hidden="true">
                  {Array.from({ length: booked }).map((_, index) => (
                    <i key={index} />
                  ))}
                </span>
              </button>
            )
          })}
        </div>

        <div className="booking-legend">
          <span>
            <i className="booking-legend__dot" /> Booked
          </span>
          <span>
            <i className="booking-legend__dot booking-legend__dot--full" /> Full
          </span>
        </div>
      </section>

      <section className="panel booking-slot-panel">
        <div className="panel__heading">
          <h2>{selectedDate ? formatDayLong(selectedDate) : 'Pick a day'}</h2>
          <span className="muted">
            {selectedDate
              ? `${info?.booked ?? 0} of ${DAILY_CAPACITY} booked`
              : `${DAILY_CAPACITY} slots per day`}
          </span>
        </div>

        <div className="booking-slot-grid">
          {selectedDate
            ? BOOKING_SLOTS.map((slot) => {
                const taken = info?.takenSlots.includes(slot.value) ?? false
                const passed = slotPassed(slot.value)
                const unavailable = taken || passed
                const active = selectedSlot === slot.value
                return (
                  <button
                    className={[
                      'booking-slot',
                      unavailable ? 'booking-slot--taken' : '',
                      active ? 'booking-slot--active' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    disabled={unavailable || !complete}
                    key={slot.value}
                    onClick={() => {
                      setSelectedSlot(slot.value)
                      setSuccess(null)
                    }}
                    type="button"
                  >
                    <strong>{slot.label}</strong>
                    <span>{taken ? 'Booked' : passed ? 'Closed' : 'Open'}</span>
                  </button>
                )
              })
            : BOOKING_SLOTS.map((slot) => (
                <div className="booking-slot booking-slot--placeholder" key={slot.value}>
                  <strong>{slot.label}</strong>
                  <span>Choose a date</span>
                </div>
              ))}
        </div>

        {selectedDate && selectedSlot !== null ? (
          <form className="booking-form" onSubmit={submit}>
            <div className="booking-form__grid">
              <label className="field">
                <span>Animal kind</span>
                <select
                  onChange={(event) => setAnimalKind(event.target.value)}
                  value={animalKind}
                >
                  <option value="Hog">Hog</option>
                  <option value="Goat">Goat</option>
                </select>
              </label>
              <label className="field">
                <span>Head count</span>
                <input
                  max={500}
                  min={1}
                  onChange={(event) => setHeadCount(event.target.value)}
                  required
                  type="number"
                  value={headCount}
                />
              </label>
            </div>
            <label className="field">
              <span>Notes for the slaughterhouse</span>
              <textarea
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Truck access, gate code, special handling…"
                rows={3}
                value={notes}
              />
            </label>
            <p className="muted">
              Booking is binding once the slaughterhouse confirms the call. Cancellation and moves
              must be requested in the app.
            </p>
            <button className="button button--primary" disabled={busy || !complete} type="submit">
              {busy ? 'Reserving…' : 'Reserve this slot'}
            </button>
          </form>
        ) : null}

        {!selectedDate ? (
          <p className="muted">Select a day on the calendar to see its pickup windows.</p>
        ) : null}
      </section>
      </div>
    </div>
  )
}
