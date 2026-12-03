import { useState } from 'react'
import { X } from 'lucide-react'
import type { NewBatchInput, OptionRow } from '../data/types'

function today(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function RegisterBatchDialog({
  owners,
  kinds,
  onClose,
  onSubmit,
}: {
  owners: OptionRow[]
  kinds: OptionRow[]
  onClose: () => void
  onSubmit: (input: NewBatchInput) => Promise<void> | void
}) {
  const [ownerId, setOwnerId] = useState(owners[0]?.id ?? 0)
  const [kindId, setKindId] = useState(kinds[0]?.id ?? 0)
  const [receivedDate, setReceivedDate] = useState(today)
  const [headCount, setHeadCount] = useState(1)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!ownerId || !kindId) {
      setError('Choose an owner and animal kind.')
      return
    }
    if (headCount < 1 || headCount > 500) {
      setError('Head count must be between 1 and 500.')
      return
    }

    setBusy(true)
    try {
      await onSubmit({
        ownerId,
        animalKindId: kindId,
        receivedDate,
        headCount,
        notes: notes.trim() || null,
      })
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <form
        aria-label="Register batch"
        aria-modal="true"
        className="dialog"
        noValidate
        onSubmit={submit}
        role="dialog"
      >
        <div className="dialog__header">
          <div>
            <p className="eyebrow">Batch book</p>
            <h2>Register batch</h2>
          </div>
          <button aria-label="Close" className="icon-button" onClick={onClose} type="button">
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="dialog__grid">
          <label className="field">
            <span>Owner</span>
            <select onChange={(event) => setOwnerId(Number(event.target.value))} value={ownerId}>
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {owner.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Animal kind</span>
            <select onChange={(event) => setKindId(Number(event.target.value))} value={kindId}>
              {kinds.map((kind) => (
                <option key={kind.id} value={kind.id}>
                  {kind.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Received date</span>
            <input
              onChange={(event) => setReceivedDate(event.target.value)}
              type="date"
              value={receivedDate}
            />
          </label>

          <label className="field">
            <span>Head count</span>
            <input
              max={500}
              min={1}
              onChange={(event) => setHeadCount(Number(event.target.value))}
              type="number"
              value={headCount}
            />
          </label>

          <label className="field field--full">
            <span>Notes</span>
            <textarea
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              value={notes}
            />
          </label>
        </div>

        {error ? <div className="inline-error">{error}</div> : null}

        <div className="dialog__actions">
          <button className="button button--ghost" onClick={onClose} type="button">
            Cancel
          </button>
          <button className="button button--primary" disabled={busy} type="submit">
            {busy ? 'Registering…' : 'Register batch'}
          </button>
        </div>
      </form>
    </div>
  )
}
