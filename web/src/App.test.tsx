import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { signInDemo } from './auth/session'

beforeEach(() => {
  localStorage.clear()
})

describe('App', () => {
  it('opens on the owner sign-in screen', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: /continue as demo owner/i })).toBeInTheDocument()
    expect(screen.queryByText('B-2026-0007')).not.toBeInTheDocument()
  })

  it('enters the workspace after the demo sign in', async () => {
    const user = userEvent.setup()

    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /continue as demo owner/i }))

    expect(screen.getByRole('heading', { name: 'Your batches' })).toBeInTheDocument()
    expect(screen.getByText('B-2026-0007')).toBeInTheDocument()
  })

  it('opens a batch detail from a direct link', () => {
    signInDemo()

    render(
      <MemoryRouter initialEntries={['/batch/b-2026-0007']}>
        <App />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'B-2026-0007' })).toBeInTheDocument()
    expect(screen.getByText(/step 7 of 9/i)).toBeInTheDocument()
  })

  it('shows a safe message for an unknown batch', () => {
    signInDemo()

    render(
      <MemoryRouter initialEntries={['/batch/not-mine']}>
        <App />
      </MemoryRouter>,
    )

    expect(screen.getByText(/this batch is not available/i)).toBeInTheDocument()
  })

  it('signs out from the account screen', async () => {
    const user = userEvent.setup()
    signInDemo()

    render(
      <MemoryRouter initialEntries={['/account']}>
        <App />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /sign out/i }))

    expect(screen.getByRole('button', { name: /continue as demo owner/i })).toBeInTheDocument()
  })
})
