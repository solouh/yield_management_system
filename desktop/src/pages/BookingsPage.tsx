import { useCallback, useState } from 'react'
import { BookingsScreen } from '../screens/BookingsScreen'
import { ErrorState, LoadingState } from '../components/States'
import { repository } from '../data/repository'
import type { UserRole } from '../data/types'
import { useAsync } from '../hooks/useAsync'

export function BookingsPage({ role }: { role: UserRole }) {
  const load = useCallback(() => repository.listBookings(), [])
  const state = useAsync(load, [load])
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
      state.reload()
    } finally {
      setBusy(false)
    }
  }

  if (state.loading) return <LoadingState label="Reading the owner bookings…" />
  if (state.error || !state.data) {
    return <ErrorState message={state.error ?? 'No bookings returned.'} onRetry={state.reload} />
  }

  return (
    <BookingsScreen
      bookings={state.data}
      busy={busy}
      error={null}
      onCancel={(id, note) => run(() => repository.cancelBooking(id, note))}
      onConfirm={(id, callNote) => run(() => repository.confirmBooking(id, callNote).then(() => undefined))}
      onDecline={(id, note) => run(() => repository.declineBooking(id, note))}
      onDismiss={(id) => run(() => repository.dismissBookingRequest(id))}
      onMove={(id, date, slot) => run(() => repository.moveBooking(id, date, slot))}
      onOpenMap={(url) => void repository.openExternalUrl(url)}
      onRestore={(id) => run(() => repository.restoreBooking(id))}
      role={role}
    />
  )
}
