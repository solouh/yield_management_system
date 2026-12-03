import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { OwnerDetailsPanel } from './OwnerDetailsPanel'
import type { AnimalRow } from '../data/types'

const animals: AnimalRow[] = [
  {
    id: 1,
    sequence: 1,
    tagNumber: 'H-101',
    liveWeightKg: 85.5,
    hotCarcassKg: null,
    slaughterDate: null,
    inspectionStatus: 0,
    inspectionNotes: null,
    notes: null,
  },
  {
    id: 2,
    sequence: 2,
    tagNumber: 'H-102',
    liveWeightKg: 91.2,
    hotCarcassKg: null,
    slaughterDate: null,
    inspectionStatus: 0,
    inspectionNotes: null,
    notes: null,
  },
]

describe('OwnerDetailsPanel', () => {
  it('saves edited tags and live weights', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn().mockResolvedValue(undefined)

    render(
      <OwnerDetailsPanel
        animals={animals}
        busy={false}
        canEdit
        locked={false}
        onReopen={vi.fn()}
        onSave={onSave}
      />,
    )

    await user.clear(screen.getByLabelText('Tag 1'))
    await user.type(screen.getByLabelText('Tag 1'), 'H-201')
    await user.clear(screen.getByLabelText('Live weight 1'))
    await user.type(screen.getByLabelText('Live weight 1'), '88.4')
    await user.click(screen.getByRole('button', { name: /save & lock details/i }))

    expect(onSave).toHaveBeenCalledWith([
      { tagNumber: 'H-201', liveWeightKg: 88.4 },
      { tagNumber: 'H-102', liveWeightKg: 91.2 },
    ])
  })

  it('imports a pasted tag list', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn().mockResolvedValue(undefined)

    render(
      <OwnerDetailsPanel
        animals={[]}
        busy={false}
        canEdit
        locked={false}
        onReopen={vi.fn()}
        onSave={onSave}
      />,
    )

    await user.click(screen.getByRole('button', { name: /paste list/i }))
    await user.type(
      screen.getByLabelText(/paste tag, weight lines/i),
      'H-301, 80.2\nH-302, 90.3',
    )
    await user.click(screen.getByRole('button', { name: /use list/i }))
    await user.click(screen.getByRole('button', { name: /save & lock details/i }))

    expect(onSave).toHaveBeenCalledWith([
      { tagNumber: 'H-301', liveWeightKg: 80.2 },
      { tagNumber: 'H-302', liveWeightKg: 90.3 },
    ])
  })

  it('shows the locked list and reopens it', async () => {
    const user = userEvent.setup()
    const onReopen = vi.fn().mockResolvedValue(undefined)

    render(
      <OwnerDetailsPanel
        animals={animals}
        busy={false}
        canEdit
        locked
        onReopen={onReopen}
        onSave={vi.fn()}
      />,
    )

    expect(screen.getByText('Locked for arrival')).toBeInTheDocument()
    expect(screen.getByText('H-101')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /reopen details/i }))

    expect(onReopen).toHaveBeenCalled()
  })
})
