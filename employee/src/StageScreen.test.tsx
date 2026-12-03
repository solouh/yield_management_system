import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { StageScreen } from './StageScreen'
import type { EmployeeState, FloorStage } from './types'

const state: EmployeeState = {
  paired: true,
  deviceId: 'tablet-1',
  serverUrl: 'https://192.168.0.10:8787',
  fingerprint: 'fingerprint',
  current: null,
  offline: false,
  pendingCount: 0,
  pendingSubmissionId: null,
  lastError: null,
  accounts: [],
  user: { id: 3, username: 'jose', displayName: 'Jose Cruz' },
  accountsSyncedAt: null,
  accountsStale: false,
}

const stage: FloorStage = {
  batchId: 9,
  batchNumber: 'B-2026-0011',
  ownerName: 'Green Valley Farm',
  kindName: 'Hog',
  headCount: 4,
  currentStage: 3,
  completedStages: [0, 1, 2],
  stageStartedAt: '2026-12-03 09:00:00',
  blockers: [],
}

function renderStage(overrides: Partial<FloorStage> = {}, onAdvance = vi.fn().mockResolvedValue(undefined)) {
  render(
    <StageScreen
      busy={false}
      error={null}
      message={null}
      onAdvance={onAdvance}
      onLogout={vi.fn()}
      onRefresh={vi.fn()}
      onUnpair={vi.fn()}
      stage={{ ...stage, ...overrides }}
      state={state}
      user={{ id: 3, username: 'jose', displayName: 'Jose Cruz' }}
    />,
  )
  return { onAdvance }
}

describe('StageScreen', () => {
  it('shows the open floor stage and completes it', async () => {
    const user = userEvent.setup()
    const { onAdvance } = renderStage()

    expect(screen.getByRole('heading', { name: 'Slaughter' })).toBeInTheDocument()
    expect(screen.getByText(/B-2026-0011/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /complete slaughter/i }))

    expect(onAdvance).toHaveBeenCalledWith(9)
  })

  it('blocks completion until the required data is recorded', () => {
    renderStage({ blockers: ['2 animals are missing a hot carcass weight.'] })

    expect(screen.getByRole('button', { name: /complete slaughter/i })).toBeDisabled()
    expect(screen.getByText(/2 animals are missing a hot carcass weight/i)).toBeInTheDocument()
  })

  it('shows an idle state when no batch is on the floor', () => {
    render(
      <StageScreen
        busy={false}
        error={null}
        message={null}
        onAdvance={vi.fn()}
        onLogout={vi.fn()}
        onRefresh={vi.fn()}
        onUnpair={vi.fn()}
        stage={null}
        state={state}
        user={{ id: 3, username: 'jose', displayName: 'Jose Cruz' }}
      />,
    )

    expect(screen.getByRole('heading', { name: /no batch in progress/i })).toBeInTheDocument()
  })
})
