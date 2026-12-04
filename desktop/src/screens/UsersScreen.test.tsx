import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { UsersScreen } from './UsersScreen'
import type { AuditRow, UserRow } from '../data/types'

const users: UserRow[] = [
  {
    id: 1,
    username: 'admin',
    displayName: 'Shop Owner',
    role: 'admin',
    isActive: true,
    mustChangeSecret: false,
    hasPassword: true,
    hasPin: false,
    lastLoginAt: '2026-12-03T12:00:00',
    createdAt: '2026-12-01T08:00:00',
  },
  {
    id: 3,
    username: 'jose',
    displayName: 'Jose Cruz',
    role: 'floor',
    isActive: true,
    mustChangeSecret: false,
    hasPassword: false,
    hasPin: true,
    lastLoginAt: null,
    createdAt: '2026-12-02T08:00:00',
  },
]

const audit: AuditRow[] = [
  {
    id: 1,
    username: 'admin',
    displayName: 'Demo Admin',
    action: 'auth.login',
    entityType: 'user',
    entityId: '1',
    detailsJson: null,
    createdAt: '2026-12-03T12:00:00',
  },
]

const now = new Date('2026-12-03T12:10:00')

const baseProps = {
  users,
  audit,
  now,
  busy: false,
  onUpdate: vi.fn().mockResolvedValue(undefined),
  onReset: vi.fn().mockResolvedValue(undefined),
}

describe('UsersScreen', () => {
  it('shows roles and creates a supervisor account', async () => {
    const user = userEvent.setup()
    const onCreate = vi.fn().mockResolvedValue(undefined)

    render(<UsersScreen {...baseProps} onCreate={onCreate} />)

    expect(screen.getByText('Jose Cruz')).toBeInTheDocument()
    expect(screen.getByText('Floor staff')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /add account/i }))
    const dialog = screen.getByRole('dialog', { name: /add account/i })
    await user.type(within(dialog).getByLabelText('Display name'), 'Maria Santos')
    await user.type(within(dialog).getByLabelText('Username'), 'maria')
    await user.type(within(dialog).getByLabelText(/password/i), 'strongpass1')
    await user.click(within(dialog).getByRole('button', { name: /add account/i }))

    expect(onCreate).toHaveBeenCalledWith({
      displayName: 'Maria Santos',
      username: 'maria',
      role: 'supervisor',
      secret: 'strongpass1',
    })
  })

  it('uses a PIN field for floor staff', async () => {
    const user = userEvent.setup()

    render(<UsersScreen {...baseProps} onCreate={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: /add account/i }))
    const dialog = screen.getByRole('dialog', { name: /add account/i })
    await user.selectOptions(within(dialog).getByLabelText('Role'), 'floor')

    expect(within(dialog).getByLabelText(/tablet pin/i)).toBeInTheDocument()
  })
})
