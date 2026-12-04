import { useState } from 'react'
import { CalendarClock, Mail, MapPin, Phone, RotateCcw } from 'lucide-react'
import { TABLE_PAGE_SIZE, TablePagination, TableSearch } from '../components/TableControls'
import type { RemoteBooking, UserRole } from '../data/types'
import { formatDate, formatDateTime, toDateOnly } from '../domain/time'
import { useNow } from '../useNow'

const SLOT_LABELS = ['06:00 – 13:00', '13:00 – 20:00']

type BookingTab = 'waiting' | 'confirmed' | 'requests' | 'archive'

const TABS: BookingTab[] = ['waiting', 'confirmed', 'requests', 'archive']

const TAB_LABELS: Record<BookingTab, string> = {
  waiting: 'Waiting for call',
  confirmed: 'Confirmed',
  requests: 'Requests',
  archive: 'Archive',
}

function statusLabel(booking: RemoteBooking): string {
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

function statusExplanation(booking: RemoteBooking): string {
  if (booking.status === 'requested') {
    return 'Waiting for the Booking officer to call and confirm.'
  }
  if (booking.status === 'confirmed') {
    const schedule = `Scheduled for ${formatDate(booking.bookingDate)} · ${SLOT_LABELS[booking.slot]}.`
    return booking.batchNumber ? `${schedule} Batch ${booking.batchNumber} is in the queue.` : schedule
  }
  if (booking.status === 'declined') {
    return 'Declined — the owner was notified.'
  }
  if (booking.status === 'cancelled') {
    return 'Cancelled — the slot is free.'
  }
  return 'Completed and closed.'
}

function statusTone(
  status: RemoteBooking['status'],
): 'waiting' | 'confirmed' | 'cancelled' | 'declined' | 'completed' {
  if (status === 'requested') return 'waiting'
  if (status === 'confirmed') return 'confirmed'
  if (status === 'cancelled') return 'cancelled'
  if (status === 'declined') return 'declined'
  return 'completed'
}

function requestLabel(request: NonNullable<RemoteBooking['changeRequest']>): string {
  return request === 'cancel' ? 'Cancel requested' : 'Move requested'
}

function bookingMatches(booking: RemoteBooking, query: string): boolean {
  const haystack = [
    booking.owner.farmName,
    booking.reference,
    booking.animalKind,
    booking.owner.contactName,
    booking.owner.phone,
    booking.owner.email,
    statusLabel(booking),
    booking.changeRequest ? requestLabel(booking.changeRequest) : '',
  ]
    .join(' ')
    .toLowerCase()

  return haystack.includes(query)
}

function byBookingDate(left: RemoteBooking, right: RemoteBooking): number {
  return left.bookingDate.localeCompare(right.bookingDate) || left.slot - right.slot
}

function emptyMessage(tab: BookingTab): string {
  if (tab === 'waiting') return 'No bookings waiting for a call.'
  if (tab === 'confirmed') return 'No confirmed bookings.'
  if (tab === 'requests') return 'No move or cancel requests.'
  return 'The archive is empty.'
}

function BookingStatusBadge({ booking }: { booking: RemoteBooking }) {
  return (
    <span className={`booking-status booking-status--${statusTone(booking.status)}`}>
      <span className="booking-status__dot" aria-hidden="true" />
      {statusLabel(booking)}
    </span>
  )
}

function BookingRequestBadge({
  request,
}: {
  request: NonNullable<RemoteBooking['changeRequest']>
}) {
  return (
    <span className={`booking-request booking-request--${request}`}>
      <span className="booking-request__dot" aria-hidden="true" />
      {requestLabel(request)}
    </span>
  )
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
  onOpenMap,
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
  onOpenMap?: (url: string) => void
}) {
  const waiting = bookings
    .filter((booking) => booking.status === 'requested')
    .sort(byBookingDate)
  const confirmed = bookings
    .filter((booking) => booking.status === 'confirmed')
    .sort(byBookingDate)
  const requests = bookings
    .filter(
      (booking) =>
        (booking.status === 'requested' || booking.status === 'confirmed') &&
        booking.changeRequest !== null,
    )
    .sort(byBookingDate)
  const archived = bookings
    .filter(
      (booking) =>
        booking.status === 'cancelled' ||
        booking.status === 'declined' ||
        booking.status === 'completed',
    )
    .sort((left, right) => right.bookingDate.localeCompare(left.bookingDate))

  const tabBookings: Record<BookingTab, RemoteBooking[]> = {
    waiting,
    confirmed,
    requests,
    archive: archived,
  }

  const [tab, setTab] = useState<BookingTab>('waiting')
  const [selectedId, setSelectedId] = useState(
    bookings.find((booking) => booking.status === 'requested')?.id ?? bookings[0]?.id ?? '',
  )
  const [callNote, setCallNote] = useState('')
  const [declineNote, setDeclineNote] = useState('')
  const [cancelNote, setCancelNote] = useState('')
  const [moveDate, setMoveDate] = useState('')
  const [moveSlot, setMoveSlot] = useState(0)
  const [localError, setLocalError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const visible = tabBookings[tab]
  const searchTerm = search.trim().toLowerCase()
  const filtered = searchTerm
    ? visible.filter((booking) => bookingMatches(booking, searchTerm))
    : visible
  const pageCount = Math.max(1, Math.ceil(filtered.length / TABLE_PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageStart = (currentPage - 1) * TABLE_PAGE_SIZE
  const pageBookings = filtered.slice(pageStart, pageStart + TABLE_PAGE_SIZE)
  const selected = filtered.find((booking) => booking.id === selectedId) ?? filtered[0] ?? null
  const activeCount = waiting.length + confirmed.length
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

  function changeTab(next: BookingTab) {
    setTab(next)
    setPage(1)
    setLocalError(null)
    const term = search.trim().toLowerCase()
    const list = term
      ? tabBookings[next].filter((booking) => bookingMatches(booking, term))
      : tabBookings[next]
    if (list[0]) {
      choose(list[0])
    } else {
      setSelectedId('')
    }
  }

  function changeSearch(next: string) {
    setSearch(next)
    setPage(1)
    const term = next.trim().toLowerCase()
    const list = term ? visible.filter((booking) => bookingMatches(booking, term)) : visible
    if (list.length === 0) {
      setSelectedId('')
    } else if (!list.some((booking) => booking.id === selectedId)) {
      choose(list[0])
    }
  }

  function changePage(next: number) {
    setPage(next)
    const first = filtered[(next - 1) * TABLE_PAGE_SIZE]
    if (first) {
      choose(first)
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
    const id = selected.id
    await run(async () => {
      await onConfirm(id, callNote)
      setCallNote('')
      setTab('confirmed')
      setSelectedId(id)
    })
  }

  async function decline() {
    if (!selected) return
    const id = selected.id
    await run(async () => {
      await onDecline(id, declineNote)
      setDeclineNote('')
      setTab('archive')
      setSelectedId(id)
    })
  }

  async function cancel() {
    if (!selected) return
    const id = selected.id
    await run(async () => {
      await onCancel(id, cancelNote)
      setCancelNote('')
      setTab('archive')
      setSelectedId(id)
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
      setTab('waiting')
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
      </div>

      <section className="booking-summary-line" aria-label="Booking status summary">
        <span>
          <strong>{activeCount}</strong> active
        </span>
        <span>
          <strong>{waiting.length}</strong> waiting for call
        </span>
        <span>
          <strong>{confirmed.length}</strong> confirmed
        </span>
        <span>
          <strong>{requests.length}</strong> {requests.length === 1 ? 'request' : 'requests'}
        </span>
      </section>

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
        <>
          <div className="table-toolbar">
            <TableSearch
              label="Search bookings"
              onChange={changeSearch}
              placeholder="Farm, reference, kind…"
              value={search}
            />
            <span className="muted">
              {filtered.length} {filtered.length === 1 ? 'booking' : 'bookings'}
            </span>
          </div>

          <div className="bookings-layout">
          <section className="panel bookings-table-panel">
            <div className="bookings-panel__head">
              <div className="bookings-tabs" role="tablist" aria-label="Booking status">
                {TABS.map((key) => (
                  <button
                    aria-selected={tab === key}
                    className={`bookings-tab bookings-tab--${key}${
                      tab === key ? ' bookings-tab--active' : ''
                    }`}
                    key={key}
                    onClick={() => changeTab(key)}
                    role="tab"
                    type="button"
                  >
                    <span className="bookings-tab__dot" aria-hidden="true" />
                    {TAB_LABELS[key]} <b>{tabBookings[key].length}</b>
                  </button>
                ))}
              </div>
            </div>

            <div id="bookings-tabpanel" role="tabpanel">
              {filtered.length === 0 ? (
                <p className="muted bookings-empty-note">
                  {searchTerm
                    ? `No farms, references or contacts match “${search.trim()}”.`
                    : emptyMessage(tab)}
                </p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table bookings-table">
                    <thead>
                      <tr>
                        <th>Farm</th>
                        <th>Date &amp; slot</th>
                        <th>Head</th>
                        <th>Status</th>
                        <th>Request</th>
                        <th aria-label="Open booking" />
                      </tr>
                    </thead>
                    <tbody>
                      {pageBookings.map((booking) => {
                        const actionLabel =
                          booking.changeRequest || booking.status === 'requested'
                            ? 'Review'
                            : 'View'
                        return (
                          <tr
                            className={
                              selected?.id === booking.id ? 'bookings-table__row--active' : undefined
                            }
                            key={booking.id}
                            onClick={() => choose(booking)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault()
                                choose(booking)
                              }
                            }}
                            tabIndex={0}
                          >
                            <td>
                              <span className="bookings-farm">{booking.owner.farmName}</span>
                              <span className="bookings-sub">{booking.reference}</span>
                            </td>
                            <td>
                              <span>{formatDate(booking.bookingDate)}</span>
                              <span className="bookings-sub">{SLOT_LABELS[booking.slot]}</span>
                            </td>
                            <td>
                              <span className="bookings-head-count">{booking.headCount} head</span>
                              <span className="bookings-sub">{booking.animalKind}</span>
                            </td>
                            <td>
                              <BookingStatusBadge booking={booking} />
                            </td>
                            <td>
                              {booking.changeRequest ? (
                                <BookingRequestBadge request={booking.changeRequest} />
                              ) : (
                                <span className="muted">—</span>
                              )}
                            </td>
                            <td>
                              <button
                                aria-label={`${actionLabel} ${booking.owner.farmName}`}
                                className="bookings-row-action"
                                onClick={(event) => {
                                  event.stopPropagation()
                                  choose(booking)
                                }}
                                type="button"
                              >
                                {actionLabel}
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {filtered.length > 0 ? (
                <TablePagination
                  itemLabel="bookings"
                  onPageChange={changePage}
                  page={currentPage}
                  pageCount={pageCount}
                  pageSize={TABLE_PAGE_SIZE}
                  total={filtered.length}
                />
              ) : null}
            </div>
          </section>

          {selected ? (
            <section className="panel booking-admin-detail bookings-detail">
              <div className="panel__heading bookings-detail__head">
                <h2>{selected.owner.farmName}</h2>
                <div className="bookings-badges">
                  <BookingStatusBadge booking={selected} />
                  {selected.changeRequest ? (
                    <BookingRequestBadge request={selected.changeRequest} />
                  ) : null}
                </div>
              </div>

              <p
                className={`booking-status-note booking-status-note--${statusTone(
                  selected.status,
                )}`}
              >
                <strong>{statusLabel(selected)}</strong>
                <span>{statusExplanation(selected)}</span>
              </p>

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
                  <a
                    href={mapUrl}
                    onClick={(event) => {
                      event.preventDefault()
                      if (onOpenMap) {
                        onOpenMap(mapUrl)
                      } else {
                        window.open(mapUrl, '_blank', 'noopener')
                      }
                    }}
                    rel="noreferrer"
                    target="_blank"
                  >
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

              {selected.confirmedBy ? (
                <p className="booking-attribution">
                  Confirmed by <strong>{selected.confirmedBy}</strong>
                  {selected.confirmedAt ? ` · ${formatDateTime(selected.confirmedAt)}` : ''}
                </p>
              ) : null}
              {selected.cancelledBy ? (
                <p className="booking-attribution">
                  Cancelled by <strong>{selected.cancelledBy}</strong>
                  {selected.cancelledAt ? ` · ${formatDateTime(selected.cancelledAt)}` : ''}
                </p>
              ) : null}

              {selected.notes ? <p className="muted">Owner note: {selected.notes}</p> : null}
              {selected.changeRequest ? (
                <p
                  className={`booking-notice booking-notice--${
                    selected.changeRequest === 'cancel' ? 'danger' : 'warning'
                  }`}
                >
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
                        Confirm &amp; add to queue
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
            <section className="panel booking-admin-detail bookings-detail">
              <p className="muted">Select a booking to see the owner and the available actions.</p>
            </section>
          )}
        </div>
        </>
      )}
    </div>
  )
}
