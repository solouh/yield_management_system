import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SignInScreen } from './SignInScreen'

describe('SignInScreen', () => {
  it('lets the demo owner in without email', async () => {
    const user = userEvent.setup()
    const onDemoSignIn = vi.fn()

    render(<SignInScreen onDemoSignIn={onDemoSignIn} />)

    await user.click(screen.getByRole('button', { name: /continue as demo owner/i }))

    expect(onDemoSignIn).toHaveBeenCalledOnce()
  })

  it('shows a helpful message when the magic link is requested', async () => {
    const user = userEvent.setup()

    render(<SignInScreen onDemoSignIn={() => {}} />)
    await user.type(screen.getByLabelText(/email/i), 'owner@greenvalley.test')
    await user.click(screen.getByRole('button', { name: /send sign-in link/i }))

    expect(screen.getByText(/magic links are not connected yet/i)).toBeInTheDocument()
  })
})
