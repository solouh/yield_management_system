import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ArrivalScreen } from './ArrivalScreen'
import type { EmployeeState, SubmissionReceipt } from './types'

const state: EmployeeState = {
  paired: true,
  deviceId: 'device-12345678',
  serverUrl: 'https://192.168.0.10:8787',
  fingerprint: 'a'.repeat(64),
  current: {
    batchId: 8,
    batchNumber: 'B-2026-0008',
    ownerName: 'Green Valley Farm',
    kindName: 'Hog',
    expectedHeadCount: 3,
    receivedDate: '2026-12-03 08:00:00',
    stageStartedAt: '2026-12-03 08:10:00',
    animals: [
      { sequence: 1, tagNumber: 'H-101', liveWeightKg: 101.2 },
      { sequence: 2, tagNumber: 'H-102', liveWeightKg: 98.4 },
      { sequence: 3, tagNumber: 'H-103', liveWeightKg: 105.1 },
    ],
  },
  offline: false,
  pendingCount: 0,
  pendingSubmissionId: null,
  lastError: null,
  accounts: [],
  user: { id: 3, username: 'jose', displayName: 'Jose Cruz' },
  accountsSyncedAt: '2026-12-03 08:00:00',
  accountsStale: false,
}

const baseProps = {
  state,
  user: state.user!,
  submissionId: null,
  receipt: null,
  busy: false,
  error: null,
  onRetry: vi.fn().mockResolvedValue(undefined),
  onReset: vi.fn(),
  onLogout: vi.fn(),
  onUnpair: vi.fn(),
}

describe('ArrivalScreen', () => {
  it('records a condition for each tag and keeps the owner weights', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn().mockResolvedValue(undefined)

    render(<ArrivalScreen {...baseProps} onSave={onSave} />)

    expect(screen.getByRole('heading', { name: 'B-2026-0008' })).toBeInTheDocument()
    expect(screen.getByText('98.4 kg')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Limping H-102' }))
    await user.click(screen.getByRole('button', { name: 'Dead H-103' }))
    await user.click(screen.getByRole('button', { name: /save arrival/i }))

    expect(onSave).toHaveBeenCalledWith({
      batchId: 8,
      headCount: 3,
      deadCount: 1,
      animals: [
        { tagNumber: 'H-101', liveWeightKg: 101.2, condition: 'healthy' },
        { tagNumber: 'H-102', liveWeightKg: 98.4, condition: 'limping' },
        { tagNumber: 'H-103', liveWeightKg: 105.1, condition: 'dead' },
      ],
      notes: null,
    })
  })

  it('filters the owner tag list', async () => {
    const user = userEvent.setup()

    render(<ArrivalScreen {...baseProps} onSave={vi.fn()} />)

    await user.type(screen.getByLabelText('Find tag'), '102')

    expect(screen.getByText('H-102')).toBeInTheDocument()
    expect(screen.queryByText('H-101')).not.toBeInTheDocument()
    expect(screen.queryByText('H-103')).not.toBeInTheDocument()
  })

  it('shows the admin decision for a submitted arrival', () => {
    const receipt: SubmissionReceipt = {
      id: 'submission-1',
      status: 2,
      reviewNote: 'Tag H-102 is not in the batch.',
    }

    render(
      <ArrivalScreen
        {...baseProps}
        receipt={receipt}
        submissionId="submission-1"
        onSave={vi.fn()}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Arrival rejected' })).toBeInTheDocument()
    expect(screen.getByText(/tag h-102/i)).toBeInTheDocument()
  })

  it('shows an empty state when no batch is at arrival', () => {
    render(
      <ArrivalScreen
        {...baseProps}
        onSave={vi.fn()}
        state={{ ...state, current: null }}
      />,
    )

    expect(screen.getByRole('heading', { name: 'No batch waiting' })).toBeInTheDocument()
  })
})
