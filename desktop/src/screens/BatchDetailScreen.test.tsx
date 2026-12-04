import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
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

  it('limits and pages the animal table', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <BatchDetailScreen detail={createDemoBatchDetail(now)} now={now} />
      </MemoryRouter>,
    )

    expect(screen.getByText('Showing 1–10 of 12 animals')).toBeInTheDocument()
    expect(screen.queryByText('H-012')).not.toBeInTheDocument()

    const panel = screen.getByRole('heading', { name: 'Animals' }).closest('.panel')
    await user.click(within(panel as HTMLElement).getByRole('button', { name: /next page/i }))

    expect(screen.getByText('Showing 11–12 of 12 animals')).toBeInTheDocument()
    expect(screen.getByText('H-012')).toBeInTheDocument()
  })

  it('searches the yield lines inside a batch', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <BatchDetailScreen detail={createDemoBatchDetail(now)} now={now} />
      </MemoryRouter>,
    )

    expect(screen.getByText('Showing 1–10 of 36 yield lines')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Search yield lines'), 'Ham')

    expect(screen.getByText('Showing 1–6 of 6 yield lines')).toBeInTheDocument()
    expect(screen.getAllByText('Ham').length).toBeGreaterThan(0)
    expect(screen.queryByText('Offal')).not.toBeInTheDocument()
  })

  it('opens the owner map pin through the desktop handler', async () => {
    const user = userEvent.setup()
    const onOpenMap = vi.fn()
    render(
      <MemoryRouter>
        <BatchDetailScreen
          detail={createDemoBatchDetail(now)}
          now={now}
          onOpenMap={onOpenMap}
        />
      </MemoryRouter>,
    )

    const mapLink = screen.getByRole('link', { name: /open farm pin on the map/i })
    expect(mapLink).toHaveAttribute('href', expect.stringContaining('openstreetmap.org'))
    expect(mapLink.getAttribute('href')).toContain('mlat=8.9475')
    expect(mapLink.getAttribute('href')).toContain('mlon=125.5406')

    await user.click(mapLink)
    expect(onOpenMap).toHaveBeenCalledWith(expect.stringContaining('openstreetmap.org'))
  })
})
