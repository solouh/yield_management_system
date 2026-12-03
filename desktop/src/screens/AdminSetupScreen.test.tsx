import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AdminSetupScreen } from './AdminSetupScreen'

describe('AdminSetupScreen', () => {
  it('creates the first admin account', async () => {
    const user = userEvent.setup()
    const onSetup = vi.fn().mockResolvedValue(undefined)

    render(<AdminSetupScreen onSetup={onSetup} />)

    await user.type(screen.getByLabelText('Display name'), 'Shop Owner')
    await user.type(screen.getByLabelText('Username'), 'owner')
    await user.type(screen.getByLabelText('Password'), 'strongpass1')
    await user.type(screen.getByLabelText('Confirm password'), 'strongpass1')
    await user.click(screen.getByRole('button', { name: /create admin account/i }))

    expect(onSetup).toHaveBeenCalledWith({
      displayName: 'Shop Owner',
      username: 'owner',
      password: 'strongpass1',
    })
  })

  it('rejects mismatched passwords', async () => {
    const user = userEvent.setup()
    const onSetup = vi.fn()

    render(<AdminSetupScreen onSetup={onSetup} />)

    await user.type(screen.getByLabelText('Display name'), 'Shop Owner')
    await user.type(screen.getByLabelText('Username'), 'owner')
    await user.type(screen.getByLabelText('Password'), 'strongpass1')
    await user.type(screen.getByLabelText('Confirm password'), 'strongpass2')
    await user.click(screen.getByRole('button', { name: /create admin account/i }))

    expect(onSetup).not.toHaveBeenCalled()
    expect(screen.getByText(/do not match/i)).toBeInTheDocument()
  })
})
