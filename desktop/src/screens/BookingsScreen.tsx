import { useState } from 'react'
import { Archive, CalendarClock, Mail, MapPin, Phone, RotateCcw } from 'lucide-react'
import type { RemoteBooking, UserRole } from '../data/types'
import { formatDate, toDateOnly } from '../domain/time'
import { useNow } from '../useNow'

const SLOT_LABELS = ['06:00 – 13:00', '13:00 – 20:00']

function statusLabel(booking: RemoteBooking): string {
  if (booking.changeRequest === 'cancel') return 'Cancel request'
  if (booking.changeRequest === 'move') return 'Move request'
  switch (booking.status) {
    case 'requested':
      return 'Waiting for call'
    case 'confirmed':
      return 'Confirmed'
    case 'declined':
      return 'Declined'
    case 'cancelled':
      return 'Cancelled'
    case 'completed':
      return 'Completed'
  }
}

function statusTone(booking: RemoteBooking): string {
  if (booking.changeRequest) return 'warning'
  if (booking.status === 'confirmed') return 'success'
  if (booking.status === 'requested') return 'accent'
  if (booking.status === 'declined' || booking.status === 'cancelled') return 'danger'
  return 'neutral'
}

export function BookingsScreen({
  bookings,
  role,
  busy,
  error,
  onConfirm,
  onDecline,
  onCancel,
  onMove,
  onDismiss,
  onRestore,
}: {
  bookings: RemoteBooking[]
  role: UserRole
  busy: boolean
  error: string | null
  onConfirm: (id: string, callNote: string) => Promise<void>
  onDecline: (id: string, note: string) => Promise<void>
  onCancel: (id: string, note: string) => Promise<void>
  onMove: (id: string, bookingDate: string, slot: number) => Promise<void>
  onDismiss: (id: string) => Promise<void>
  onRestore: (id: string) => Promise<void>
}) {
  const active = bookings.filter(
    (booking) => booking.status === 'requested' || booking.status === 'confirmed',
  )
  const archived = bookings
    .filter(
      (booking) =>
        booking.status === 'cancelled' ||
        booking.status === 'declined' ||
        booking.status === 'completed',
    )
    .sort((left, right) => right.bookingDate.localeCompare(left.bookingDate))
  const [view, setView] = useState<'active' | 'archive'>('active')
  const [selectedId, setSelectedId] = useState(active[0]?.id ?? bookings[0]?.id ?? '')
  const [callNote, setCallNote] = useState('')
  const [declineNote, setDeclineNote] = useState('')
  const [cancelNote, setCancelNote] = useState('')
  const [moveDate, setMoveDate] = useState('')
  const [moveSlot, setMoveSlot] = useState(0)
  const [localError, setLocalError] = useState<string | null>(null)

  const visible = view === 'active' ? active : archived
  const selected = visible.find((booking) => booking.id === selectedId) ?? visible[0] ?? null
  const isAdmin = role === 'admin'
  const now = useNow(60_000)
  const today = toDateOnly(now)
  const selectedIsPast = selected ? selected.bookingDate < today : false
  const mapUrl =
    selected?.owner.latitude != null && selected.owner.longitude != null
      ? `https://www.openstreetmap.org/?mlat=${selected.owner.latitude}&mlon=${selected.owner.longitude}#map=16/${selected.owner.latitude}/${selected.owner.longitude}`
      : null

  function choose(booking: RemoteBooking) {
    setSelectedId(booking.id)
    setCallNote('')
    setDeclineNote('')
    setCancelNote('')
    setMoveDate(booking.bookingDate)
    setMoveSlot(booking.slot)
    setLocalError(null)
  }

  function toggleView() {
    const next = view === 'active' ? 'archive' : 'active'
    const list = next === 'active' ? active : archived
    setView(next)
    setLocalError(null)
    if (list[0]) {
      choose(list[0])
    } else {
      setSelectedId('')
    }
  }

  async function run(action: () => Promise<void>) {
    setLocalError(null)
    try {
      await action()
    } catch (reason) {
      setLocalError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  async function confirm() {
    if (!selected) return
    await run(async () => {
      await onConfirm(selected.id, callNote)
      setCallNote('')
    })
  }

  async function decline() {
    if (!selected) return
    await run(async () => {
      await onDecline(selected.id, declineNote)
      setDeclineNote('')
    })
  }

  async function cancel() {
    if (!selected) return
    await run(async () => {
      await onCancel(selected.id, cancelNote)
      setCancelNote('')
    })
  }

  async function move() {
    if (!selected) return
    await run(async () => {
      await onMove(selected.id, moveDate, moveSlot)
    })
  }

  async function dismiss() {
    if (!selected) return
    await run(async () => {
      await onDismiss(selected.id)
    })
  }

  async function restore() {
    if (!selected) return
    const id = selected.id
    await run(async () => {
      await onRestore(id)
      setView('active')
      setSelectedId(id)
    })
  }

  return (
    <div className="page">
      <div className="bookings-head">
        <div>
          <p className="eyebrow">Owner bookings</p>
          <h1>Bookings</h1>
          <p className="muted">
            Call the owner, confirm the booking, and the scheduled batch enters the queue.
          </p>
        </div>
        <div className="bookings-head__actions">
          <span className="status-pill status-pill--neutral">
            <span className="status-pill__dot" aria-hidden="true" />
            {active.length} active
          </span>
          <button
            aria-pressed={view === 'archive'}
            className={`button button--ghost button--small${
              view === 'archive' ? ' button--selected' : ''
            }`}
            onClick={toggleView}
            type="button"
          >
            <Archive size={14} aria-hidden="true" />
            {view === 'archive' ? 'Back to active' : 'Archive'}
            {view === 'active' && archived.length > 0 ? ` (${archived.length})` : ''}
          </button>
        </div>
      </div>

      {error ? <div className="inline-error">{error}</div> : null}
      {localError ? <div className="inline-error">{localError}</div> : null}

      {bookings.length === 0 ? (
        <section className="empty-state empty-state--large">
          <CalendarClock size={28} aria-hidden="true" />
          <strong>No bookings yet</strong>
          <p className="muted">
            Owner bookings from the booking app appear here, ready for the confirmation call.
          </p>
        </section>
      ) : (
        <div className="bookings-grid">
          <section className="panel bookings-list">
            <div className="panel__heading">
              <h2>{view === 'active' ? 'Booking list' : 'Archived bookings'}</h2>
              <span className="muted">
                {visible.length} {view === 'active' ? 'active' : 'closed'}
              </span>
            </div>
            <div className="booking-admin-list">
              {visible.length === 0 ? (
                <p className="muted bookings-empty-note">
                  {view === 'active'
                    ? 'No active bookings. Closed bookings are kept in the archive.'
                    : 'The archive is empty.'}
                </p>
              ) : null}
              {visible.map((booking) => (
                <button
                  className={`booking-admin-row ${
                    selected?.id === booking.id ? 'booking-admin-row--active' : ''
                  }`}
                  key={booking.id}
                  onClick={() => choose(booking)}
                  type="button"
                >
                  <span className="booking-admin-row__top">
                    <strong>{booking.owner.farmName}</strong>
                    <span className={`booking-admin-status booking-admin-status--${statusTone(booking)}`}>
                      {statusLabel(booking)}
                    </span>
                  </span>
                  <span className="muted">
                    {formatDate(booking.bookingDate)} · {SLOT_LABELS[booking.slot]} ·{' '}
                    {booking.headCount} head
                  </span>
                  <span className="booking-admin-reference">{booking.reference}</span>
                </button>
              ))}
            </div>
          </section>

          {selected ? (
            <section className="panel booking-admin-detail">
              <div className="panel__heading">
                <h2>{selected.owner.farmName}</h2>
                <span className={`booking-admin-status booking-admin-status--${statusTone(selected)}`}>
                  {statusLabel(selected)}
                </span>
              </div>

              <div className="booking-owner-card">
                <div>
                  <span className="muted">Contact</span>
                  <strong>{selected.owner.contactName || 'Not provided'}</strong>
                </div>
                <a href={`tel:${selected.owner.phone}`}>
                  <Phone size={14} aria-hidden="true" />
                  {selected.owner.phone || 'No phone'}
                </a>
                <a href={`mailto:${selected.owner.email}`}>
                  <Mail size={14} aria-hidden="true" />
                  {selected.owner.email || 'No email'}
                </a>
                <span>
                  <MapPin size={14} aria-hidden="true" />
                  {selected.owner.address || 'No address'}
                </span>
                {mapUrl ? (
                  <a href={mapUrl} rel="noreferrer" target="_blank">
                    Open farm pin on the map
                  </a>
                ) : (
                  <span className="muted">No map pin on the profile.</span>
                )}
              </div>

              <div className="booking-admin-facts">
                <span>
                  <strong>{formatDate(selected.bookingDate)}</strong>
                  {SLOT_LABELS[selected.slot]}
                </span>
                <span>
                  <strong>{selected.animalKind}</strong>
                  {selected.headCount} head
                </span>
                <span>
                  <strong>{selected.reference}</strong>
                  Booking reference
                </span>
                {selected.batchNumber ? (
                  <span>
                    <strong>{selected.batchNumber}</strong>
                    Local batch
                  </span>
                ) : null}
              </div>

              {selected.notes ? <p className="muted">Owner note: {selected.notes}</p> : null}
              {selected.changeRequest ? (
                <p className="booking-notice booking-notice--warning">
                  Owner requested a {selected.changeRequest}.
                  {selected.changeNote ? ` Note: ${selected.changeNote}` : ''}
                  {selected.preferredDate
                    ? ` Preferred: ${formatDate(selected.preferredDate)} · ${
                        SLOT_LABELS[selected.preferredSlot ?? 0]
                      }`
                    : ''}
                </p>
              ) : null}
              {selected.declineNote ? (
                <p className="inline-error">Declined: {selected.declineNote}</p>
              ) : null}
              {selected.cancelNote ? (
                <p className="inline-error">Cancelled: {selected.cancelNote}</p>
              ) : null}

              {selected.changeRequest ? (
                <button className="button button--ghost button--small" onClick={dismiss} type="button">
                  Dismiss the request
                </button>
              ) : null}

              {selected.status === 'requested' ? (
                <>
                  <div className="booking-admin-section">
                    <h3>Call and confirm</h3>
                    <label className="field">
                      <span>Call note (required)</span>
                      <textarea
                        onChange={(event) => setCallNote(event.target.value)}
                        placeholder="Called the owner, confirmed head count and pickup time…"
                        rows={3}
                        value={callNote}
                      />
                    </label>
                    <div className="booking-admin-actions">
                      <button
                        className="button button--primary"
                        disabled={busy || callNote.trim() === ''}
                        onClick={confirm}
                        type="button"
                      >
                        Confirm & add to queue
                      </button>
                    </div>
                  </div>

                  <details className="booking-admin-section">
                    <summary>Decline this booking</summary>
                    <label className="field">
                      <span>Reason for the owner</span>
                      <textarea
                        onChange={(event) => setDeclineNote(event.target.value)}
                        rows={2}
                        value={declineNote}
                      />
                    </label>
                    <button
                      className="button button--danger-ghost"
                      disabled={busy || declineNote.trim() === ''}
                      onClick={decline}
                      type="button"
                    >
                      Decline booking
                    </button>
                  </details>
                </>
              ) : null}

              {selected.status === 'confirmed' ? (
                <div className="booking-admin-section">
                  <h3>Move this booking</h3>
                  <div className="booking-admin-move">
                    <label className="field">
                      <span>New date</span>
                      <input
                        onChange={(event) => setMoveDate(event.target.value)}
                        type="date"
                        value={moveDate}
                      />
                    </label>
                    <label className="field">
                      <span>New time</span>
                      <select
                        onChange={(event) => setMoveSlot(Number(event.target.value))}
                        value={moveSlot}
                      >
                        {SLOT_LABELS.map((label, index) => (
                          <option key={label} value={index}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <button
                    className="button button--ghost"
                    disabled={busy || !moveDate}
                    onClick={move}
                    type="button"
                  >
                    Move booking
                  </button>
                </div>
              ) : null}

              {isAdmin && selected.status === 'cancelled' ? (
                <div className="booking-admin-section">
                  <h3>Restore this booking</h3>
                  {selectedIsPast ? (
                    <p className="muted">
                      This date has passed. The owner needs to make a new booking from their
                      calendar.
                    </p>
                  ) : (
                    <>
                      <p className="muted">
                        Restoring returns the booking to Requested. Call the owner and confirm it
                        again before it re-enters the queue.
                      </p>
                      <button
                        className="button button--ghost"
                        disabled={busy}
                        onClick={restore}
                        type="button"
                      >
                        <RotateCcw size={14} aria-hidden="true" />
                        Restore booking
                      </button>
                    </>
                  )}
                </div>
              ) : null}

              {isAdmin &&
              (selected.status === 'requested' || selected.status === 'confirmed') ? (
                <details className="booking-admin-section">
                  <summary>Admin: cancel this booking</summary>
                  <label className="field">
                    <span>Reason</span>
                    <textarea
                      onChange={(event) => setCancelNote(event.target.value)}
                      rows={2}
                      value={cancelNote}
                    />
                  </label>
                  <button
                    className="button button--danger-ghost"
                    disabled={busy || cancelNote.trim() === ''}
                    onClick={cancel}
                    type="button"
                  >
                    Cancel booking
                  </button>
                </details>
              ) : null}
            </section>
          ) : (
            <section className="panel booking-admin-detail">
              <p className="muted">
                {view === 'active'
                  ? 'Select an active booking to see the owner and the confirmation call.'
                  : 'Select an archived booking to see its details.'}
              </p>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
