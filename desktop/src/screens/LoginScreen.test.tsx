import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LoginScreen } from './LoginScreen'

describe('LoginScreen', () => {
  it('signs in with a username and password', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn().mockResolvedValue(undefined)

    render(<LoginScreen onLogin={onLogin} />)

    await user.type(screen.getByLabelText('Username'), 'admin')
    await user.type(screen.getByLabelText('Password'), 'localpass123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(onLogin).toHaveBeenCalledWith('admin', 'localpass123')
  })

  it('requires both fields', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn()

    render(<LoginScreen onLogin={onLogin} />)

    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(onLogin).not.toHaveBeenCalled()
    expect(screen.getByText(/enter your username and password/i)).toBeInTheDocument()
  })
})
