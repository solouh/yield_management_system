import type { Booking, BookingStatus } from './types'
import { bookingStatusLabel } from './types'

export function BookingStatusBadge({
  status,
  changeRequest,
}: {
  status: BookingStatus
  changeRequest?: Booking['changeRequest']
}) {
  const tone =
    status === 'confirmed'
      ? 'success'
      : status === 'requested'
        ? 'accent'
        : status === 'declined' || status === 'cancelled'
          ? 'danger'
          : 'neutral'

  return (
    <span className="booking-status-group">
      <span className={`booking-status booking-status--${tone}`}>{bookingStatusLabel(status)}</span>
      {changeRequest === 'cancel' ? (
        <span className="booking-status booking-status--warning">Cancellation requested</span>
      ) : null}
      {changeRequest === 'move' ? (
        <span className="booking-status booking-status--warning">Move requested</span>
      ) : null}
    </span>
  )
}
