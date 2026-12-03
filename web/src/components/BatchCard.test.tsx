import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { BatchCard } from './BatchCard'
import { activeBatch, queuedBatch } from '../test/fixtures'

describe('BatchCard', () => {
  it('shows the batch identity, status and live stage', () => {
    render(
      <MemoryRouter>
        <BatchCard batch={activeBatch} now={new Date('2026-12-03T10:00:00')} />
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: /B-2026-0007/ })

    expect(link).toHaveAttribute('href', '/batch/b-0007')
    expect(screen.getByText('On the line')).toBeInTheDocument()
    expect(screen.getByText(/Cutting & packing/)).toBeInTheDocument()
    expect(screen.getByText(/12 head/)).toBeInTheDocument()
    expect(screen.getByText('Updated 4 min ago')).toBeInTheDocument()
  })

  it('shows queue wording for a waiting batch', () => {
    render(
      <MemoryRouter>
        <BatchCard batch={queuedBatch} now={new Date('2026-12-03T10:00:00')} />
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: /B-2026-0008/ })
    expect(within(link).getByText('In queue')).toBeInTheDocument()
    expect(within(link).getByText(/waiting for the line/i)).toBeInTheDocument()
  })
})
