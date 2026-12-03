import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StageStepper } from './StageStepper'
import { BATCH_STAGES } from '../domain/stages'
import type { StageRecord } from '../domain/types'

const stages: StageRecord[] = BATCH_STAGES.slice(0, 6).map((stage) => ({
  stage: stage.id,
  startedAt: '2026-12-03T08:00:00',
  completedAt: '2026-12-03T08:30:00',
}))
stages.push({ stage: 6, startedAt: '2026-12-03T09:00:00', completedAt: null })

describe('StageStepper', () => {
  it('shows all nine stages with the live stage current', () => {
    render(<StageStepper stages={stages} />)

    expect(screen.getAllByRole('listitem')).toHaveLength(9)
    const current = screen.getByText('Cutting & packing').closest('li')
    expect(current).toHaveAttribute('data-state', 'current')
    expect(screen.getByText('Pickup').closest('li')).toHaveAttribute('data-state', 'completed')
    expect(screen.getByText('Frozen').closest('li')).toHaveAttribute('data-state', 'upcoming')
  })
})
