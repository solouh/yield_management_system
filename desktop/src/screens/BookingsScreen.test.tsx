import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { RemoteBooking } from '../data/types'
import { BookingsScreen } from './BookingsScreen'

function booking(
  id: string,
  status: RemoteBooking['status'],
  overrides: Partial<RemoteBooking> = {},
): RemoteBooking {
  return {
    id,
    reference: `YT-${id.toUpperCase()}`,
    ownerId: 'owner-1',
    bookingDate: '2099-01-10',
    slot: 0,
    startTime: '06:00:00',
    animalKind: 'Hog',
    headCount: 4,
    notes: null,
    status,
    callNote: null,
    confirmedAt: null,
    declineNote: null,
    cancelNote: status === 'cancelled' ? 'Owner cancelled by phone' : null,
    cancelledAt: status === 'cancelled' ? '2026-12-02T08:00:00Z' : null,
    changeRequest: null,
    changeNote: null,
    preferredDate: null,
    preferredSlot: null,
    batchNumber: null,
    scheduledAt: null,
    createdAt: '2026-12-01T08:00:00Z',
    owner: {
      farmName: `${id} farm`,
      contactName: 'Owner One',
      phone: '0700000000',
      email: 'owner@example.test',
      address: 'Farm road',
      latitude: null,
      longitude: null,
    },
    ...overrides,
  }
}

function renderScreen(
  bookings: RemoteBooking[],
  role: 'admin' | 'booking' = 'admin',
  onRestore = vi.fn().mockResolvedValue(undefined),
) {
  render(
    <BookingsScreen
      bookings={bookings}
      busy={false}
      error={null}
      onCancel={vi.fn()}
      onConfirm={vi.fn()}
      onDecline={vi.fn()}
      onDismiss={vi.fn()}
      onMove={vi.fn()}
      onRestore={onRestore}
      role={role}
    />,
  )
  return { onRestore }
}

describe('BookingsScreen archive', () => {
  it('hides closed bookings until the archive is opened', async () => {
    const user = userEvent.setup()
    renderScreen([
      booking('active', 'requested', { owner: { ...booking('x', 'requested').owner, farmName: 'Green Valley Farm' } }),
      booking('closed', 'cancelled', { owner: { ...booking('x', 'requested').owner, farmName: 'Hillcrest Farm' } }),
    ])

    expect(screen.getAllByText('Green Valley Farm').length).toBeGreaterThan(0)
    expect(screen.queryByText('Hillcrest Farm')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /archive \(1\)/i }))

    expect(screen.queryByText('Green Valley Farm')).not.toBeInTheDocument()
    expect(screen.getAllByText('Hillcrest Farm').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /back to active/i })).toBeInTheDocument()
  })

  it('restores a cancelled future booking to requested', async () => {
    const user = userEvent.setup()
    const { onRestore } = renderScreen([booking('closed', 'cancelled')])

    await user.click(screen.getByRole('button', { name: /archive/i }))
    await user.click(screen.getByRole('button', { name: /restore booking/i }))

    expect(onRestore).toHaveBeenCalledWith('closed')
  })

  it('does not offer restore once the booking date has passed', async () => {
    const user = userEvent.setup()
    renderScreen([booking('old', 'cancelled', { bookingDate: '2000-01-10' })])

    await user.click(screen.getByRole('button', { name: /archive/i }))

    expect(screen.queryByRole('button', { name: /restore booking/i })).not.toBeInTheDocument()
    expect(screen.getByText(/date has passed/i)).toBeInTheDocument()
  })

  it('keeps restore admin-only', async () => {
    const user = userEvent.setup()
    renderScreen([booking('closed', 'cancelled')], 'booking')

    await user.click(screen.getByRole('button', { name: /archive/i }))

    expect(screen.queryByRole('button', { name: /restore booking/i })).not.toBeInTheDocument()
  })
})
