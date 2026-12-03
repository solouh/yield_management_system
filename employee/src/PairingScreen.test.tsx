import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PairingScreen } from './PairingScreen'

const fingerprint = 'a'.repeat(64)

describe('PairingScreen', () => {
  it('pairs with manual server details', async () => {
    const user = userEvent.setup()
    const onPair = vi.fn().mockResolvedValue(undefined)

    render(<PairingScreen deviceId="device-12345678" onPair={onPair} />)

    await user.type(screen.getByLabelText(/server address/i), 'https://192.168.0.10:8787')
    await user.type(screen.getByLabelText(/pairing code/i), '123456')
    await user.type(screen.getByLabelText(/certificate fingerprint/i), fingerprint)
    await user.click(screen.getByRole('button', { name: /pair tablet/i }))

    expect(onPair).toHaveBeenCalledWith(
      'https://192.168.0.10:8787',
      '123456',
      fingerprint,
    )
  })

  it('rejects a non-HTTPS server', async () => {
    const user = userEvent.setup()
    const onPair = vi.fn()

    render(<PairingScreen deviceId="device-12345678" onPair={onPair} />)

    await user.type(screen.getByLabelText(/server address/i), 'http://192.168.0.10:8787')
    await user.type(screen.getByLabelText(/pairing code/i), '123456')
    await user.type(screen.getByLabelText(/certificate fingerprint/i), fingerprint)
    await user.click(screen.getByRole('button', { name: /pair tablet/i }))

    expect(onPair).not.toHaveBeenCalled()
    expect(screen.getByText(/must start with https/i)).toBeInTheDocument()
  })
})
