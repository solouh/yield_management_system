import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RegisterBatchDialog } from './RegisterBatchDialog'

const owners = [
  { id: 1, name: 'Green Valley Farm' },
  { id: 2, name: 'Riverside Goats' },
]
const kinds = [
  { id: 1, name: 'Hog' },
  { id: 2, name: 'Goat' },
]

describe('RegisterBatchDialog', () => {
  it('submits the chosen owner, kind and head count', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const onClose = vi.fn()

    render(
      <RegisterBatchDialog
        kinds={kinds}
        onClose={onClose}
        onSubmit={onSubmit}
        owners={owners}
      />,
    )

    await user.selectOptions(screen.getByLabelText('Animal kind'), '2')
    await user.clear(screen.getByLabelText('Head count'))
    await user.type(screen.getByLabelText('Head count'), '14')
    await user.click(screen.getByRole('button', { name: 'Register batch' }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerId: 1,
        animalKindId: 2,
        headCount: 14,
        notes: null,
      }),
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('rejects an invalid head count', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()

    render(
      <RegisterBatchDialog
        kinds={kinds}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        owners={owners}
      />,
    )

    await user.clear(screen.getByLabelText('Head count'))
    await user.type(screen.getByLabelText('Head count'), '0')
    await user.click(screen.getByRole('button', { name: 'Register batch' }))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText(/between 1 and 500/i)).toBeInTheDocument()
  })
})
