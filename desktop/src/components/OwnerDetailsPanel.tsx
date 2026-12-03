import { useMemo, useState } from 'react'
import { ClipboardPaste, Lock, Plus, Trash2, Unlock } from 'lucide-react'
import type { AnimalRow, OwnerAnimalInput } from '../data/types'
import { parseOwnerList } from '../domain/ownerList'

interface EditableRow {
  tagNumber: string
  liveWeightKg: string
}

function rowsFrom(animals: AnimalRow[]): EditableRow[] {
  if (animals.length === 0) return [{ tagNumber: '', liveWeightKg: '' }]
  return animals.map((animal) => ({
    tagNumber: animal.tagNumber ?? '',
    liveWeightKg: animal.liveWeightKg > 0 ? String(animal.liveWeightKg) : '',
  }))
}

export function OwnerDetailsPanel({
  animals,
  locked,
  canEdit,
  busy,
  onSave,
  onReopen,
}: {
  animals: AnimalRow[]
  locked: boolean
  canEdit: boolean
  busy: boolean
  onSave: (animals: OwnerAnimalInput[]) => Promise<void>
  onReopen: () => Promise<void>
}) {
  const editing = !locked
  const [rows, setRows] = useState<EditableRow[]>(() => rowsFrom(animals))
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [errors, setErrors] = useState<string[]>([])

  const totalWeight = useMemo(
    () => rows.reduce((total, row) => total + (Number(row.liveWeightKg) || 0), 0),
    [rows],
  )

  function updateRow(index: number, patch: Partial<EditableRow>) {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)))
  }

  function addRow() {
    setRows((current) => [...current, { tagNumber: '', liveWeightKg: '' }])
  }

  function removeRow(index: number) {
    setRows((current) => {
      const next = current.filter((_, rowIndex) => rowIndex !== index)
      return next.length > 0 ? next : [{ tagNumber: '', liveWeightKg: '' }]
    })
  }

  function importList() {
    const result = parseOwnerList(pasteText)
    if (result.errors.length > 0) {
      setErrors(result.errors)
      return
    }
    setRows(
      result.rows.map((row) => ({
        tagNumber: row.tagNumber,
        liveWeightKg: String(row.liveWeightKg),
      })),
    )
    setErrors([])
    setPasteOpen(false)
    setPasteText('')
  }

  async function save() {
    const cleaned = rows.filter((row) => row.tagNumber.trim() || row.liveWeightKg.trim())
    if (cleaned.length === 0) {
      setErrors(['Add at least one tag and live weight.'])
      return
    }

    const seen = new Set<string>()
    const animalsToSave: OwnerAnimalInput[] = []
    const nextErrors: string[] = []
    cleaned.forEach((row, index) => {
      const tagNumber = row.tagNumber.trim().toUpperCase()
      const liveWeightKg = Number(row.liveWeightKg)
      if (!tagNumber) {
        nextErrors.push(`Animal ${index + 1}: enter a tag.`)
        return
      }
      if (seen.has(tagNumber)) {
        nextErrors.push(`Animal ${index + 1}: tag ${tagNumber} appears more than once.`)
        return
      }
      if (!Number.isFinite(liveWeightKg) || liveWeightKg <= 0 || liveWeightKg > 2000) {
        nextErrors.push(`Animal ${index + 1}: enter a live weight between 0.1 and 2000 kg.`)
        return
      }
      seen.add(tagNumber)
      animalsToSave.push({ tagNumber, liveWeightKg })
    })

    if (nextErrors.length > 0) {
      setErrors(nextErrors)
      return
    }

    setErrors([])
    try {
      await onSave(animalsToSave)
    } catch (reason) {
      setErrors([reason instanceof Error ? reason.message : String(reason)])
    }
  }

  async function reopen() {
    setErrors([])
    try {
      await onReopen()
    } catch (reason) {
      setErrors([reason instanceof Error ? reason.message : String(reason)])
    }
  }

  return (
    <section className="panel owner-details">
      <div className="panel__heading">
        <div>
          <h2>Owner details</h2>
          <span className="muted">
            Tags and live weights recorded after check-in, before the truck leaves the farm.
          </span>
        </div>
        <span className={`owner-status ${locked ? 'owner-status--locked' : 'owner-status--draft'}`}>
          {locked ? <Lock size={12} aria-hidden="true" /> : <Unlock size={12} aria-hidden="true" />}
          {locked ? 'Locked for arrival' : 'Needs owner details'}
        </span>
      </div>

      {locked && !editing ? (
        <>
          {animals.length > 0 ? (
            <div className="table-wrap">
              <table className="data-table owner-table">
                <thead>
                  <tr>
                    <th className="numeric">#</th>
                    <th>Tag</th>
                    <th className="numeric">Live weight</th>
                  </tr>
                </thead>
                <tbody>
                  {animals.map((animal) => (
                    <tr key={animal.id}>
                      <td className="numeric">{animal.sequence}</td>
                      <td className="owner-tag">{animal.tagNumber ?? '—'}</td>
                      <td className="numeric">{animal.liveWeightKg.toFixed(1)} kg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No owner animals recorded.</p>
          )}
          <div className="owner-details__footer">
            <span className="muted">
              {animals.length} tags · {totalWeight.toFixed(1)} kg
            </span>
            {canEdit ? (
              <button className="button button--ghost" disabled={busy} onClick={reopen} type="button">
                <Unlock size={14} aria-hidden="true" />
                Reopen details
              </button>
            ) : null}
          </div>
        </>
      ) : (
        <>
          {!canEdit ? (
            <p className="inline-error">
              Owner details can only be edited before the batch reaches the Arrival stage.
            </p>
          ) : null}

          <div className="owner-details__toolbar">
            <button
              className="button button--ghost button--small"
              disabled={!canEdit || busy}
              onClick={() => setPasteOpen((open) => !open)}
              type="button"
            >
              <ClipboardPaste size={14} aria-hidden="true" />
              Paste list
            </button>
            <button
              className="button button--ghost button--small"
              disabled={!canEdit || busy}
              onClick={addRow}
              type="button"
            >
              <Plus size={14} aria-hidden="true" />
              Add animal
            </button>
          </div>

          {pasteOpen ? (
            <div className="owner-paste">
              <label className="field">
                <span>Paste TAG, WEIGHT lines</span>
                <textarea
                  onChange={(event) => setPasteText(event.target.value)}
                  placeholder={'H-101, 85.5\nH-102, 91.2'}
                  rows={5}
                  value={pasteText}
                />
              </label>
              <div className="owner-paste__actions">
                <button className="button button--primary button--small" onClick={importList} type="button">
                  Use list
                </button>
                <button
                  className="button button--ghost button--small"
                  onClick={() => {
                    setPasteOpen(false)
                    setPasteText('')
                    setErrors([])
                  }}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}

          <div className="table-wrap">
            <table className="data-table owner-table">
              <thead>
                <tr>
                  <th className="numeric">#</th>
                  <th>Tag</th>
                  <th className="numeric">Live weight (kg)</th>
                  <th aria-label="Remove" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={index}>
                    <td className="numeric">{index + 1}</td>
                    <td>
                      <input
                        aria-label={`Tag ${index + 1}`}
                        className="owner-input owner-input--tag"
                        onChange={(event) => updateRow(index, { tagNumber: event.target.value.toUpperCase() })}
                        placeholder="H-101"
                        value={row.tagNumber}
                      />
                    </td>
                    <td className="numeric">
                      <input
                        aria-label={`Live weight ${index + 1}`}
                        className="owner-input owner-input--weight"
                        inputMode="decimal"
                        min="0"
                        onChange={(event) => updateRow(index, { liveWeightKg: event.target.value })}
                        placeholder="85.5"
                        step="0.1"
                        type="number"
                        value={row.liveWeightKg}
                      />
                    </td>
                    <td>
                      <button
                        aria-label={`Remove animal ${index + 1}`}
                        className="icon-button icon-button--small"
                        disabled={!canEdit || busy}
                        onClick={() => removeRow(index)}
                        type="button"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {errors.length > 0 ? (
            <div className="inline-error">
              {errors.map((error) => (
                <p key={error}>{error}</p>
              ))}
            </div>
          ) : null}

          <div className="owner-details__footer">
            <span className="muted">
              {rows.length} rows · {totalWeight.toFixed(1)} kg
            </span>
            <button
              className="button button--primary"
              disabled={!canEdit || busy}
              onClick={save}
              type="button"
            >
              <Lock size={14} aria-hidden="true" />
              {busy ? 'Locking…' : 'Save & lock details'}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
