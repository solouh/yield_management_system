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

function named(
  id: string,
  status: RemoteBooking['status'],
  farmName: string,
  overrides: Partial<RemoteBooking> = {},
): RemoteBooking {
  const record = booking(id, status, overrides)
  return { ...record, owner: { ...record.owner, farmName } }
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

describe('BookingsScreen status tabs', () => {
  it('switches between waiting, confirmed and archive tabs', async () => {
    const user = userEvent.setup()
    renderScreen([
      named('waiting', 'requested', 'Green Valley Farm'),
      named('confirmed', 'confirmed', 'Riverside Farm'),
      named('closed', 'cancelled', 'Hillcrest Farm'),
    ])

    expect(screen.getAllByText('Green Valley Farm').length).toBeGreaterThan(0)
    expect(screen.queryByText('Riverside Farm')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /confirmed/i }))

    expect(screen.getAllByText('Riverside Farm').length).toBeGreaterThan(0)
    expect(screen.queryByText('Green Valley Farm')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /archive/i }))

    expect(screen.getAllByText('Hillcrest Farm').length).toBeGreaterThan(0)
    expect(screen.queryByText('Riverside Farm')).not.toBeInTheDocument()
  })

  it('shows move requests separately from the booking status', async () => {
    const user = userEvent.setup()
    renderScreen([
      named('move', 'confirmed', 'Move Farm', {
        changeRequest: 'move',
        changeNote: 'Truck broke down',
        preferredDate: '2099-01-12',
        preferredSlot: 1,
      }),
    ])

    await user.click(screen.getByRole('tab', { name: /confirmed/i }))

    expect(screen.getAllByText('Move Farm').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Confirmed').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Move requested').length).toBeGreaterThan(0)

    await user.click(screen.getByRole('tab', { name: /requests/i }))

    expect(screen.getAllByText('Move Farm').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Move requested').length).toBeGreaterThan(0)
  })
})

describe('BookingsScreen archive', () => {
  it('hides closed bookings until the archive is opened', async () => {
    const user = userEvent.setup()
    renderScreen([
      named('active', 'requested', 'Green Valley Farm'),
      named('closed', 'cancelled', 'Hillcrest Farm'),
    ])

    expect(screen.getAllByText('Green Valley Farm').length).toBeGreaterThan(0)
    expect(screen.queryByText('Hillcrest Farm')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /archive/i }))

    expect(screen.queryByText('Green Valley Farm')).not.toBeInTheDocument()
    expect(screen.getAllByText('Hillcrest Farm').length).toBeGreaterThan(0)
  })

  it('restores a cancelled future booking to requested', async () => {
    const user = userEvent.setup()
    const { onRestore } = renderScreen([booking('closed', 'cancelled')])

    await user.click(screen.getByRole('tab', { name: /archive/i }))
    await user.click(screen.getByRole('button', { name: /restore booking/i }))

    expect(onRestore).toHaveBeenCalledWith('closed')
  })

  it('does not offer restore once the booking date has passed', async () => {
    const user = userEvent.setup()
    renderScreen([booking('old', 'cancelled', { bookingDate: '2000-01-10' })])

    await user.click(screen.getByRole('tab', { name: /archive/i }))

    expect(screen.queryByRole('button', { name: /restore booking/i })).not.toBeInTheDocument()
    expect(screen.getByText(/date has passed/i)).toBeInTheDocument()
  })

  it('keeps restore admin-only', async () => {
    const user = userEvent.setup()
    renderScreen([booking('closed', 'cancelled')], 'booking')

    await user.click(screen.getByRole('tab', { name: /archive/i }))

    expect(screen.queryByRole('button', { name: /restore booking/i })).not.toBeInTheDocument()
  })
})
