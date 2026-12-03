import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { BatchDetailScreen } from './BatchDetailScreen'
import { activeBatch, completedBatch, testNow } from '../test/fixtures'

describe('BatchDetailScreen', () => {
  it('shows the live batch, step and head count', () => {
    render(
      <MemoryRouter>
        <BatchDetailScreen batch={activeBatch} now={testNow} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'B-2026-0007' })).toBeInTheDocument()
    expect(screen.getByText('On the line')).toBeInTheDocument()
    expect(screen.getByText(/step 7 of 9/i)).toBeInTheDocument()
    expect(screen.getByText(/12 head/i)).toBeInTheDocument()
    expect(screen.getAllByText(/cutting & packing/i).length).toBeGreaterThan(0)
  })

  it('shows a yield summary for a returned batch', () => {
    render(
      <MemoryRouter>
        <BatchDetailScreen batch={completedBatch} now={testNow} />
      </MemoryRouter>,
    )

    expect(screen.getAllByText('Returned').length).toBeGreaterThan(0)
    expect(screen.getByText(/780 kg/)).toBeInTheDocument()
    expect(screen.getByText(/640 kg/)).toBeInTheDocument()
    expect(screen.getByText('96')).toBeInTheDocument()
  })
})
