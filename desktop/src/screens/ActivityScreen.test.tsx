import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { AuditPage } from '../data/types'
import { ActivityScreen } from './ActivityScreen'

const now = new Date('2026-12-04T12:00:00')

const data: AuditPage = {
  total: 25,
  rows: [
    {
      id: 2,
      username: 'maria',
      displayName: 'Maria Santos',
      action: 'booking.confirmed',
      entityType: 'booking',
      entityId: 'demo-booking-1',
      detailsJson: '{"batchNumber":"B-2026-0011","callNote":"Confirmed 12 head."}',
      createdAt: '2026-12-04T11:36:00',
    },
    {
      id: 1,
      username: 'admin',
      displayName: 'Demo Admin',
      action: 'auth.login',
      entityType: 'user',
      entityId: '1',
      detailsJson: null,
      createdAt: '2026-12-04T11:00:00',
    },
  ],
}

function renderScreen(overrides: Partial<Parameters<typeof ActivityScreen>[0]> = {}) {
  const onSearchChange = vi.fn()
  const onEntityTypeChange = vi.fn()
  const onPageChange = vi.fn()
  const onRetry = vi.fn()

  render(
    <ActivityScreen
      data={data}
      entityType="all"
      error={null}
      loading={false}
      now={now}
      onEntityTypeChange={onEntityTypeChange}
      onPageChange={onPageChange}
      onRetry={onRetry}
      onSearchChange={onSearchChange}
      page={1}
      search=""
      {...overrides}
    />,
  )

  return { onSearchChange, onEntityTypeChange, onPageChange, onRetry }
}

describe('ActivityScreen', () => {
  it('shows who did what with record and details', () => {
    renderScreen()

    expect(screen.getByRole('heading', { name: 'Activity' })).toBeInTheDocument()
    expect(screen.getByText('Maria Santos')).toBeInTheDocument()
    expect(screen.getByText('Booking confirmed')).toBeInTheDocument()
    expect(screen.getByText('demo-booking-1')).toBeInTheDocument()
    expect(
      screen.getByText('batch number: B-2026-0011 · call note: Confirmed 12 head.'),
    ).toBeInTheDocument()
    expect(screen.getByText('25 events')).toBeInTheDocument()
  })

  it('filters by record type and pages the trail', async () => {
    const user = userEvent.setup()
    const { onEntityTypeChange, onPageChange, onSearchChange } = renderScreen()

    await user.selectOptions(screen.getByLabelText('Filter by record type'), 'booking')
    expect(onEntityTypeChange).toHaveBeenCalledWith('booking')

    await user.click(screen.getByRole('button', { name: /next page/i }))
    expect(onPageChange).toHaveBeenCalledWith(2)

    await user.type(screen.getByLabelText('Search activity'), 'm')
    expect(onSearchChange).toHaveBeenCalledWith('m')
  })

  it('shows an empty state when nothing matches', () => {
    renderScreen({ data: { rows: [], total: 0 } })

    expect(screen.getByText('No activity matches these filters.')).toBeInTheDocument()
  })
})
