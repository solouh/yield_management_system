import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ArrivalsScreen } from './ArrivalsScreen'
import { createDemoSubmissions } from '../data/demo'
import type { EmployeeSubmission } from '../data/types'

const now = new Date('2026-12-03T10:00:00')

function manySubmissions(now: Date): EmployeeSubmission[] {
  const base = createDemoSubmissions(now)[0]
  return Array.from({ length: 12 }, (_, index) => ({
    ...base,
    id: `submission-${index + 1}`,
    batchNumber: `B-2026-${String(100 + index).padStart(4, '0')}`,
    ownerName: `Farm ${index + 1}`,
    deadCount: 0,
    status: 0 as const,
  }))
}

describe('ArrivalsScreen', () => {
  it('shows pending tablet arrivals and opens the review detail', async () => {
    const user = userEvent.setup()

    render(
      <ArrivalsScreen
        now={now}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        submissions={createDemoSubmissions(now)}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Tablet arrivals' })).toBeInTheDocument()
    expect(screen.getByText('B-2026-0008')).toBeInTheDocument()
    expect(screen.getByText(/1 dead/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /review b-2026-0008/i }))

    expect(screen.getByText(/floor-tablet-1/)).toBeInTheDocument()
    expect(screen.getByText(/booking officer to approve/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /approve arrival/i })).toBeInTheDocument()
  })

  it('filters arrivals with the status tabs', async () => {
    const user = userEvent.setup()

    render(
      <ArrivalsScreen
        now={now}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        submissions={createDemoSubmissions(now)}
      />,
    )

    expect(screen.getByText('B-2026-0008')).toBeInTheDocument()
    expect(screen.queryByText('B-2026-0007')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /applied/i }))

    expect(screen.getByText('B-2026-0007')).toBeInTheDocument()
    expect(screen.queryByText('B-2026-0008')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /rejected/i }))

    expect(screen.getByText('B-2026-0006')).toBeInTheDocument()
    expect(screen.getByText(/2 dead/)).toBeInTheDocument()
  })

  it('approves the selected arrival', async () => {
    const user = userEvent.setup()
    const onApprove = vi.fn().mockResolvedValue(undefined)

    render(
      <ArrivalsScreen
        now={now}
        onApprove={onApprove}
        onReject={vi.fn()}
        submissions={createDemoSubmissions(now)}
      />,
    )

    await user.click(screen.getByRole('button', { name: /review b-2026-0008/i }))
    await user.click(screen.getByRole('button', { name: /approve arrival/i }))

    expect(onApprove).toHaveBeenCalledWith('submission-demo-0001')
  })

  it('rejects with a reason', async () => {
    const user = userEvent.setup()
    const onReject = vi.fn().mockResolvedValue(undefined)

    render(
      <ArrivalsScreen
        now={now}
        onApprove={vi.fn()}
        onReject={onReject}
        submissions={createDemoSubmissions(now)}
      />,
    )

    await user.click(screen.getByRole('button', { name: /review b-2026-0008/i }))
    await user.click(screen.getByRole('button', { name: /reject arrival/i }))
    await user.type(screen.getByLabelText(/reason for rejection/i), 'Weights do not match')
    await user.click(screen.getByRole('button', { name: /confirm rejection/i }))

    expect(onReject).toHaveBeenCalledWith(
      'submission-demo-0001',
      'Weights do not match',
    )
  })

  it('keeps arrival review with the Booking officer', async () => {
    const user = userEvent.setup()

    render(
      <ArrivalsScreen
        canReview={false}
        now={now}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        submissions={createDemoSubmissions(now)}
      />,
    )

    await user.click(screen.getByRole('button', { name: /review b-2026-0008/i }))

    expect(screen.queryByRole('button', { name: /approve arrival/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /reject arrival/i })).not.toBeInTheDocument()
    expect(screen.getByText(/booking officer reviews and applies/i)).toBeInTheDocument()
  })

  it('opens applied arrivals as a read-only outcome', async () => {
    const user = userEvent.setup()

    render(
      <ArrivalsScreen
        now={now}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        submissions={createDemoSubmissions(now)}
      />,
    )

    await user.click(screen.getByRole('tab', { name: /applied/i }))
    await user.click(screen.getByRole('button', { name: /view b-2026-0007/i }))

    expect(screen.getByText(/review outcome/i)).toBeInTheDocument()
    expect(
      screen.getByText(/applied to the batch/i, { selector: '.arrival-status-note' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /approve arrival/i })).not.toBeInTheDocument()
  })

  it('limits the arrival list to 10 rows and pages through the rest', async () => {
    const user = userEvent.setup()

    render(
      <ArrivalsScreen
        now={now}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        submissions={manySubmissions(now)}
      />,
    )

    expect(screen.getByText('Showing 1–10 of 12 submissions')).toBeInTheDocument()
    expect(screen.getByText('B-2026-0100')).toBeInTheDocument()
    expect(screen.queryByText('B-2026-0111')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /next page/i }))

    expect(screen.getByText('Showing 11–12 of 12 submissions')).toBeInTheDocument()
    expect(screen.getByText('B-2026-0111')).toBeInTheDocument()
    expect(screen.queryByText('B-2026-0100')).not.toBeInTheDocument()
  })

  it('searches arrivals and resets to the first page', async () => {
    const user = userEvent.setup()

    render(
      <ArrivalsScreen
        now={now}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        submissions={manySubmissions(now)}
      />,
    )

    await user.click(screen.getByRole('button', { name: /next page/i }))
    await user.type(screen.getByLabelText('Search arrivals'), 'Farm 12')

    expect(screen.getByText('Showing 1–1 of 1 submissions')).toBeInTheDocument()
    expect(screen.getByText('Farm 12')).toBeInTheDocument()
    expect(screen.queryByText('Farm 1')).not.toBeInTheDocument()
  })

  it('pages long animal tag lists in the review detail', async () => {
    const user = userEvent.setup()

    render(
      <ArrivalsScreen
        now={now}
        onApprove={vi.fn()}
        onReject={vi.fn()}
        submissions={createDemoSubmissions(now)}
      />,
    )

    await user.click(screen.getByRole('button', { name: /review b-2026-0008/i }))

    expect(screen.getByText('Showing 1–10 of 12 tags')).toBeInTheDocument()
    expect(screen.queryByText('H-012')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /next page/i }))

    expect(screen.getByText('Showing 11–12 of 12 tags')).toBeInTheDocument()
    expect(screen.getByText('H-012')).toBeInTheDocument()
  })
})
