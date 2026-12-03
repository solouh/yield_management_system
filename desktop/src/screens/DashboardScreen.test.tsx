import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { DashboardScreen } from './DashboardScreen'
import { createDemoDashboard } from '../data/demo'

const now = new Date('2026-12-03T10:00:00')

describe('DashboardScreen', () => {
  it('shows the batch on the line with its current stage', () => {
    render(
      <MemoryRouter>
        <DashboardScreen data={createDemoDashboard(now)} now={now} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByText('B-2026-0008')).toBeInTheDocument()
    expect(screen.getAllByText(/Green Valley Farm/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/cutting & packing/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/step 7 of 9/i)).toBeInTheDocument()
  })

  it('lists the queue and expiry alerts', () => {
    render(
      <MemoryRouter>
        <DashboardScreen data={createDemoDashboard(now)} now={now} />
      </MemoryRouter>,
    )

    expect(screen.getByText('B-2026-0009')).toBeInTheDocument()
    expect(screen.getByText('B-2026-0010')).toBeInTheDocument()
    expect(screen.getByText('Offal')).toBeInTheDocument()
    expect(screen.getByText(/2 days left/i)).toBeInTheDocument()
  })

  it('opens the batch detail from the active batch', () => {
    render(
      <MemoryRouter>
        <DashboardScreen data={createDemoDashboard(now)} now={now} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: /open B-2026-0008/i })).toHaveAttribute(
      'href',
      '/batches/8',
    )
  })

  it('completes the current stage from the active batch', async () => {
    const user = userEvent.setup()
    const onAdvanceStage = vi.fn().mockResolvedValue(undefined)

    render(
      <MemoryRouter>
        <DashboardScreen
          data={createDemoDashboard(now)}
          now={now}
          onAdvanceStage={onAdvanceStage}
        />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /complete stage/i }))

    expect(onAdvanceStage).toHaveBeenCalledWith(8)
  })
})
