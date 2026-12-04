import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ArrivalsScreen } from './ArrivalsScreen'
import { createDemoSubmissions } from '../data/demo'

const now = new Date('2026-12-03T10:00:00')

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
})
