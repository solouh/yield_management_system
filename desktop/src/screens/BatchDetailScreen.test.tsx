import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { BatchDetailScreen } from './BatchDetailScreen'
import { createDemoBatchDetail } from '../data/demo'

const now = new Date('2026-12-03T10:00:00')

describe('BatchDetailScreen', () => {
  it('shows the batch summary and process', () => {
    render(
      <MemoryRouter>
        <BatchDetailScreen detail={createDemoBatchDetail(now)} now={now} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'B-2026-0008' })).toBeInTheDocument()
    expect(screen.getByText('Batch summary')).toBeInTheDocument()
    expect(screen.getByText('1,450.2 kg')).toBeInTheDocument()
    expect(screen.getAllByText(/cutting & packing/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/step 7 of 9/i)).toBeInTheDocument()
  })

  it('lists animals and yield lines', () => {
    render(
      <MemoryRouter>
        <BatchDetailScreen detail={createDemoBatchDetail(now)} now={now} />
      </MemoryRouter>,
    )

    expect(screen.getByText('H-001')).toBeInTheDocument()
    expect(screen.getAllByText('Ham').length).toBeGreaterThan(0)
    expect(screen.getAllByText('12').length).toBeGreaterThan(0)
  })
})
