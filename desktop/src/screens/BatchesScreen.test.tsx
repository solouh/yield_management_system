import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { BatchesScreen } from './BatchesScreen'
import { createDemoBatches } from '../data/demo'

const now = new Date('2026-12-03T10:00:00')

describe('BatchesScreen', () => {
  it('shows every batch with its owner and stage', () => {
    render(
      <MemoryRouter>
        <BatchesScreen batches={createDemoBatches(now)} now={now} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Batches' })).toBeInTheDocument()
    expect(screen.getByText('B-2026-0008')).toBeInTheDocument()
    expect(screen.getByText('B-2026-0009')).toBeInTheDocument()
    expect(screen.getByText('B-2026-0007')).toBeInTheDocument()
    expect(screen.getAllByText('Green Valley Farm').length).toBeGreaterThan(0)
  })

  it('filters to queued batches', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <BatchesScreen batches={createDemoBatches(now)} now={now} />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /queued/i }))

    expect(screen.getByText('B-2026-0009')).toBeInTheDocument()
    expect(screen.queryByText('B-2026-0008')).not.toBeInTheDocument()
    expect(screen.queryByText('B-2026-0007')).not.toBeInTheDocument()
  })

  it('searches by batch number or owner', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <BatchesScreen batches={createDemoBatches(now)} now={now} />
      </MemoryRouter>,
    )

    await user.type(screen.getByRole('searchbox', { name: /search batches/i }), 'riverside')

    expect(screen.getByText('B-2026-0009')).toBeInTheDocument()
    expect(screen.queryByText('B-2026-0008')).not.toBeInTheDocument()
  })

  it('links each row to its batch detail', () => {
    render(
      <MemoryRouter>
        <BatchesScreen batches={createDemoBatches(now)} now={now} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'B-2026-0008' })).toHaveAttribute(
      'href',
      '/batches/8',
    )
  })

  it('hides batch registration for view-only staff', () => {
    render(
      <MemoryRouter>
        <BatchesScreen batches={createDemoBatches(now)} now={now} />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('button', { name: /register batch/i })).not.toBeInTheDocument()
  })
})
