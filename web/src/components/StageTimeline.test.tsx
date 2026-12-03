import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StageTimeline } from './StageTimeline'
import { activeBatch, completedBatch, testNow } from '../test/fixtures'

describe('StageTimeline', () => {
  it('renders all nine stages in order', () => {
    render(<StageTimeline stages={activeBatch.stages} now={testNow} />)

    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(9)
    expect(items[0]).toHaveTextContent('Pickup')
    expect(items[8]).toHaveTextContent('Returned')
  })

  it('marks finished stages, the live stage and future stages', () => {
    render(<StageTimeline stages={activeBatch.stages} now={testNow} />)

    const pickup = screen.getByText('Pickup').closest('li')
    const cutting = screen.getByText('Cutting & packing').closest('li')
    const frozen = screen.getByText('Frozen').closest('li')

    expect(pickup).toHaveAttribute('data-state', 'completed')
    expect(within(pickup as HTMLElement).getByText('Completed')).toBeInTheDocument()

    expect(cutting).toHaveAttribute('data-state', 'current')
    expect(cutting).toHaveAttribute('aria-current', 'step')
    expect(within(cutting as HTMLElement).getByText(/in progress/i)).toBeInTheDocument()

    expect(frozen).toHaveAttribute('data-state', 'upcoming')
    expect(within(frozen as HTMLElement).getByText('Waiting')).toBeInTheDocument()
  })

  it('marks every stage completed when the batch returns', () => {
    render(<StageTimeline stages={completedBatch.stages} now={testNow} />)

    expect(screen.getAllByText('Completed')).toHaveLength(9)
  })
})
