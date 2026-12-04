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
    confirmedBy: null,
    confirmedAt: null,
    declineNote: null,
    cancelNote: status === 'cancelled' ? 'Owner cancelled by phone' : null,
    cancelledBy: null,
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

function manyBookings(): RemoteBooking[] {
  return Array.from({ length: 12 }, (_, index) =>
    named(`b${index + 1}`, 'requested', `Farm ${index + 1}`, {
      reference: `YT-${String(index + 1).padStart(4, '0')}`,
    }),
  )
}

function renderScreen(
  bookings: RemoteBooking[],
  role: 'admin' | 'booking' = 'admin',
  onRestore = vi.fn().mockResolvedValue(undefined),
  onOpenMap = vi.fn(),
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
      onOpenMap={onOpenMap}
      onRestore={onRestore}
      role={role}
    />,
  )
  return { onRestore, onOpenMap }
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

  it('limits the booking table to 10 rows and pages through the rest', async () => {
    const user = userEvent.setup()
    renderScreen(manyBookings())

    expect(screen.getByText('Showing 1–10 of 12 bookings')).toBeInTheDocument()
    expect(screen.getAllByText('Farm 1').length).toBeGreaterThan(0)
    expect(screen.queryByText('Farm 12')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /next page/i }))

    expect(screen.getByText('Showing 11–12 of 12 bookings')).toBeInTheDocument()
    expect(screen.getAllByText('Farm 12').length).toBeGreaterThan(0)
    expect(screen.queryByText('Farm 1')).not.toBeInTheDocument()
  })

  it('searches bookings and resets to the first page', async () => {
    const user = userEvent.setup()
    renderScreen(manyBookings())

    await user.click(screen.getByRole('button', { name: /next page/i }))
    await user.type(screen.getByLabelText('Search bookings'), 'Farm 12')

    expect(screen.getByText('Showing 1–1 of 1 bookings')).toBeInTheDocument()
    expect(screen.getAllByText('Farm 12').length).toBeGreaterThan(0)
    expect(screen.queryByText('Farm 2')).not.toBeInTheDocument()
  })

  it('shows who confirmed the booking', async () => {
    const user = userEvent.setup()
    renderScreen([
      named('confirmed', 'confirmed', 'Green Valley Farm', {
        confirmedBy: 'Maria Santos',
        confirmedAt: '2026-12-02T09:00:00',
      }),
    ])

    await user.click(screen.getByRole('tab', { name: /confirmed/i }))

    expect(screen.getByText(/confirmed by/i)).toBeInTheDocument()
    expect(screen.getByText('Maria Santos')).toBeInTheDocument()
  })

  it('shows a status summary and a clear status note', async () => {
    const user = userEvent.setup()
    renderScreen([
      named('waiting', 'requested', 'Green Valley Farm'),
      named('confirmed', 'confirmed', 'Riverside Farm', {
        batchNumber: 'B-2026-0011',
      }),
    ])

    const summary = screen.getByLabelText('Booking status summary')
    expect(summary.textContent).toContain('2 active')
    expect(summary.textContent).toContain('1 waiting for call')
    expect(screen.getByText(/waiting for the booking officer to call and confirm/i)).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /confirmed/i }))

    expect(screen.getByText(/scheduled for/i)).toBeInTheDocument()
    expect(screen.getByText(/batch b-2026-0011 is in the queue/i)).toBeInTheDocument()
  })

  it('opens the owner map pin through the desktop handler', async () => {
    const user = userEvent.setup()
    const onOpenMap = vi.fn()
    const baseOwner = booking('x', 'requested').owner
    renderScreen(
      [
        named('confirmed', 'confirmed', 'Green Valley Farm', {
          owner: { ...baseOwner, latitude: 14.6279, longitude: 121.2336 },
        }),
      ],
      'admin',
      undefined,
      onOpenMap,
    )

    await user.click(screen.getByRole('tab', { name: /confirmed/i }))
    await user.click(screen.getByRole('link', { name: /open farm pin on the map/i }))

    expect(onOpenMap).toHaveBeenCalledWith(expect.stringContaining('openstreetmap.org'))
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
