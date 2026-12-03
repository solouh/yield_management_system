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
  it('opens on the public landing page', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { name: /book the pickup\. follow the batch/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /create owner account/i })).toHaveAttribute(
      'href',
      '/book/signup',
    )
    expect(screen.queryByRole('button', { name: /continue as demo owner/i })).not.toBeInTheDocument()
  })

  it('links from the landing page into the booking app', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )

    expect(screen.getAllByRole('link', { name: /book a pickup/i })[0]).toHaveAttribute(
      'href',
      '/book',
    )
    expect(screen.getAllByRole('link', { name: /track my batch/i })[0]).toHaveAttribute(
      'href',
      '/book/login',
    )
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
