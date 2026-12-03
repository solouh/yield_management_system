import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AppShell } from './AppShell'
import type { SessionUser } from '../data/types'

const admin: SessionUser = {
  id: 1,
  username: 'admin',
  displayName: 'Mara Cruz',
  role: 'admin',
  mustChangeSecret: false,
}

function renderShell(overrides: Partial<SessionUser> = {}, props: Partial<Parameters<typeof AppShell>[0]> = {}) {
  const onLogout = vi.fn()
  const onThemeChange = vi.fn()

  render(
    <MemoryRouter>
      <AppShell
        isPreview={false}
        onLogout={onLogout}
        onThemeChange={onThemeChange}
        resolvedTheme="light"
        session={{ ...admin, ...overrides }}
        {...props}
      >
        <p>Page content</p>
      </AppShell>
    </MemoryRouter>,
  )

  return { onLogout, onThemeChange }
}

describe('AppShell top bar', () => {
  it('puts theme control beside the profile menu', async () => {
    const user = userEvent.setup()
    const { onThemeChange } = renderShell()

    await user.click(screen.getByRole('button', { name: /switch to dark mode/i }))
    expect(onThemeChange).toHaveBeenCalledWith('dark')

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /mara cruz/i }))

    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /users/i })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /settings/i })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /sign out/i })).toBeInTheDocument()
  })

  it('hides management links from non-admin accounts', async () => {
    const user = userEvent.setup()
    renderShell({ role: 'booking', displayName: 'Nia Flores' })

    await user.click(screen.getByRole('button', { name: /nia flores/i }))

    expect(screen.queryByRole('menuitem', { name: /users/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: /settings/i })).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /sign out/i })).toBeInTheDocument()
  })

  it('signs out from the profile menu', async () => {
    const user = userEvent.setup()
    const { onLogout } = renderShell()

    await user.click(screen.getByRole('button', { name: /mara cruz/i }))
    await user.click(screen.getByRole('menuitem', { name: /sign out/i }))

    expect(onLogout).toHaveBeenCalledTimes(1)
  })
})
