import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SettingsScreen } from './SettingsScreen'
import type { SyncStatus } from '../data/types'

const status: SyncStatus = {
  running: true,
  url: 'https://192.168.0.10:8787',
  pairingCode: '482913',
  expiresAt: Math.floor(new Date('2026-12-03T10:09:00').getTime() / 1000),
  fingerprint: 'ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12',
  error: null,
  devices: [
    {
      id: 'floor-tablet-1',
      name: 'Floor tablet 1',
      role: 'employee',
      pairedAt: '2026-12-02T08:00:00',
      lastSeenAt: '2026-12-03T09:58:00',
      revokedAt: null,
    },
  ],
}

const now = new Date('2026-12-03T10:00:00')

describe('SettingsScreen', () => {
  it('shows the pairing code, server address and paired tablets', () => {
    render(
      <SettingsScreen
        now={now}
        onNewCode={vi.fn()}
        onRevoke={vi.fn()}
        status={status}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByText('482913')).toBeInTheDocument()
    expect(screen.getByText('https://192.168.0.10:8787')).toBeInTheDocument()
    expect(screen.getByText('Floor tablet 1')).toBeInTheDocument()
  })

  it('requests a new pairing code', async () => {
    const user = userEvent.setup()
    const onNewCode = vi.fn().mockResolvedValue(undefined)

    render(
      <SettingsScreen
        now={now}
        onNewCode={onNewCode}
        onRevoke={vi.fn()}
        status={status}
      />,
    )

    await user.click(screen.getByRole('button', { name: /new pairing code/i }))

    expect(onNewCode).toHaveBeenCalledOnce()
  })

  it('revokes a paired tablet', async () => {
    const user = userEvent.setup()
    const onRevoke = vi.fn().mockResolvedValue(undefined)

    render(
      <SettingsScreen
        now={now}
        onNewCode={vi.fn()}
        onRevoke={onRevoke}
        status={status}
      />,
    )

    await user.click(screen.getByRole('button', { name: /revoke/i }))

    expect(onRevoke).toHaveBeenCalledWith('floor-tablet-1')
  })
})
