import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { BookingStageTimeline } from './BookingStageTimeline'
import type { BookingStage } from './types'

const stage: BookingStage = {
  batchNumber: 'B-2026-0008',
  currentStage: 1,
  completedStages: [0],
  updatedAt: '2026-12-03T10:30:00Z',
}

describe('BookingStageTimeline', () => {
  it('renders all nine stages as a timeline', () => {
    render(<BookingStageTimeline stage={stage} />)

    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(9)
    expect(items[0]).toHaveTextContent('Pickup')
    expect(items[8]).toHaveTextContent('Returned')
  })

  it('opens the current stage details by default', () => {
    render(<BookingStageTimeline stage={stage} />)

    const arrival = screen.getByText('Arrival').closest('li') as HTMLElement
    expect(within(arrival).getByText(/head count is checked in/i)).toBeInTheDocument()
    expect(within(arrival).getAllByText(/in progress/i).length).toBeGreaterThan(0)
    expect(within(arrival).getByRole('button', { name: /arrival/i })).toHaveAttribute(
      'aria-expanded',
      'true',
    )

    const pickup = screen.getByText('Pickup').closest('li') as HTMLElement
    expect(within(pickup).queryByText(/collected from the farm/i)).not.toBeInTheDocument()
  })

  it('opens another stage when its row is clicked', async () => {
    const user = userEvent.setup()
    render(<BookingStageTimeline stage={stage} />)

    await user.click(screen.getByRole('button', { name: /cutting & packing/i }))

    const cutting = screen.getByText('Cutting & packing').closest('li') as HTMLElement
    expect(within(cutting).getByText(/cut to your order/i)).toBeInTheDocument()

    const arrival = screen.getByText('Arrival').closest('li') as HTMLElement
    expect(within(arrival).queryByText(/head count is checked in/i)).not.toBeInTheDocument()
  })
})
