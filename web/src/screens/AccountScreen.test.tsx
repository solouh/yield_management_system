import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AccountScreen } from './AccountScreen'
import type { Operation, Owner } from '../domain/types'

const owner: Owner = {
  id: 'owner-1',
  name: 'Green Valley Farm',
  phone: '+63 917 555 0100',
  address: 'Barangay San Isidro, Pampanga',
}

const operation: Operation = {
  name: 'Hillcrest Meats',
  phone: '+63 917 555 0199',
  address: 'San Fernando, Pampanga',
}

describe('AccountScreen', () => {
  it('changes the theme preference', async () => {
    const user = userEvent.setup()
    const onThemeChange = vi.fn()

    render(
      <AccountScreen
        onSignOut={() => {}}
        onThemeChange={onThemeChange}
        operation={operation}
        owner={owner}
        themePreference="system"
      />,
    )

    await user.click(screen.getByRole('button', { name: /light/i }))

    expect(onThemeChange).toHaveBeenCalledWith('light')
  })

  it('signs the owner out', async () => {
    const user = userEvent.setup()
    const onSignOut = vi.fn()

    render(
      <AccountScreen
        onSignOut={onSignOut}
        onThemeChange={() => {}}
        operation={operation}
        owner={owner}
        themePreference="dark"
      />,
    )

    await user.click(screen.getByRole('button', { name: /sign out/i }))

    expect(onSignOut).toHaveBeenCalledOnce()
  })
})
