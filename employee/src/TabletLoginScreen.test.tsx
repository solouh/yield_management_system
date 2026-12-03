import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TabletLoginScreen } from './TabletLoginScreen'

const accounts = [
  { id: 3, username: 'jose', displayName: 'Jose Cruz', credentialVersion: 1 },
  { id: 4, username: 'ana', displayName: 'Ana Reyes', credentialVersion: 1 },
]

const baseProps = {
  accounts,
  stale: false,
  busy: false,
  error: null,
  onRefresh: vi.fn().mockResolvedValue(undefined),
  onUnpair: vi.fn(),
}

describe('TabletLoginScreen', () => {
  it('signs a floor user in with a PIN', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn().mockResolvedValue(undefined)

    render(<TabletLoginScreen {...baseProps} onLogin={onLogin} />)

    await user.click(screen.getByRole('button', { name: /Jose Cruz/i }))
    await user.type(screen.getByLabelText(/PIN for Jose Cruz/i), '2468')
    await user.click(screen.getByRole('button', { name: /start shift/i }))

    expect(onLogin).toHaveBeenCalledWith(3, '2468')
  })

  it('blocks sign in when the account cache is stale', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn()

    render(<TabletLoginScreen {...baseProps} onLogin={onLogin} stale />)

    expect(screen.getByText(/older than 30 days/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /start shift/i })).toBeDisabled()
    await user.type(screen.getByLabelText(/PIN for Jose Cruz/i), '2468')
    expect(onLogin).not.toHaveBeenCalled()
  })

  it('explains when no floor accounts are on the tablet', () => {
    render(<TabletLoginScreen {...baseProps} accounts={[]} onLogin={vi.fn()} />)

    expect(screen.getByText(/no floor staff accounts/i)).toBeInTheDocument()
  })
})
