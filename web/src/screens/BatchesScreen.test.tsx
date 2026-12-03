import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { BatchesScreen } from './BatchesScreen'
import { activeBatch, completedBatch, queuedBatch, testNow } from '../test/fixtures'

describe('BatchesScreen', () => {
  it('shows batches that are active, newest queue last', () => {
    render(
      <MemoryRouter>
        <BatchesScreen
          owner={{ id: 'owner-1', name: 'Green Valley Farm', phone: '', address: '' }}
          batches={[completedBatch, queuedBatch, activeBatch]}
          now={testNow}
        />
      </MemoryRouter>,
    )

    expect(screen.getByText('B-2026-0007')).toBeInTheDocument()
    expect(screen.getByText('B-2026-0008')).toBeInTheDocument()
    expect(screen.queryByText('B-2026-0006')).not.toBeInTheDocument()
  })

  it('switches to returned batches', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <BatchesScreen
          owner={{ id: 'owner-1', name: 'Green Valley Farm', phone: '', address: '' }}
          batches={[completedBatch, queuedBatch, activeBatch]}
          now={testNow}
        />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /returned/i }))

    expect(screen.getByText('B-2026-0006')).toBeInTheDocument()
    expect(screen.queryByText('B-2026-0007')).not.toBeInTheDocument()
  })
})
