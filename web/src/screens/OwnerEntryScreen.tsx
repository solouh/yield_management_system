import { useEffect, useMemo, useState } from 'react'
import { ClipboardPaste, Copy, Download, Plus, Trash2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { ownerListText, parseOwnerList } from '../domain/ownerList'

interface Row {
  tagNumber: string
  liveWeightKg: string
}

function draftKey(batch: string): string {
  return `yieldtrack.owner-list.${batch}`
}

function newRows(count: number): Row[] {
  return Array.from({ length: Math.max(1, count) }, () => ({ tagNumber: '', liveWeightKg: '' }))
}

function loadRows(batch: string, head: number): Row[] {
  try {
    const stored = localStorage.getItem(draftKey(batch))
    if (stored) {
      const parsed = JSON.parse(stored) as Row[]
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // A missing draft should not block the sheet.
  }
  return newRows(head)
}

export function OwnerEntryScreen() {
  const [params] = useSearchParams()
  const batch = params.get('batch') ?? 'Owner sheet'
  const owner = params.get('owner') ?? 'Batch owner'
  const kind = params.get('kind') ?? 'Hog'
  const head = Math.max(1, Math.min(500, Number(params.get('head')) || 1))

  const [rows, setRows] = useState<Row[]>(() => loadRows(batch, head))
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(draftKey(batch), JSON.stringify(rows))
    } catch {
      // Drafts are a convenience, not a requirement.
    }
  }, [batch, rows])

  const totalWeight = useMemo(
    () => rows.reduce((total, row) => total + (Number(row.liveWeightKg) || 0), 0),
    [rows],
  )

  function updateRow(index: number, patch: Partial<Row>) {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)))
    setStatus(null)
  }

  function addRow() {
    setRows((current) => [...current, { tagNumber: '', liveWeightKg: '' }])
  }

  function removeRow(index: number) {
    setRows((current) => {
      const next = current.filter((_, rowIndex) => rowIndex !== index)
      return next.length > 0 ? next : newRows(1)
    })
  }

  function importList() {
    const parsed = parseOwnerList(pasteText)
    if (parsed.errors.length > 0) {
      setErrors(parsed.errors)
      return
    }
    setRows(
      parsed.rows.map((row) => ({
        tagNumber: row.tagNumber,
        liveWeightKg: String(row.liveWeightKg),
      })),
    )
    setErrors([])
    setPasteOpen(false)
    setPasteText('')
  }

  function validatedText(): string | null {
    const cleaned = rows.filter((row) => row.tagNumber.trim() || row.liveWeightKg.trim())
    if (cleaned.length === 0) {
      setErrors(['Add at least one tag and live weight.'])
      return null
    }

    const seen = new Set<string>()
    const nextErrors: string[] = []
    const values = cleaned.map((row, index) => {
      const tagNumber = row.tagNumber.trim().toUpperCase()
      const liveWeightKg = Number(row.liveWeightKg)
      if (!tagNumber) {
        nextErrors.push(`Animal ${index + 1}: enter a tag.`)
        return null
      }
      if (seen.has(tagNumber)) {
        nextErrors.push(`Animal ${index + 1}: tag ${tagNumber} appears more than once.`)
        return null
      }
      if (!Number.isFinite(liveWeightKg) || liveWeightKg <= 0 || liveWeightKg > 2000) {
        nextErrors.push(`Animal ${index + 1}: enter a live weight between 0.1 and 2000 kg.`)
        return null
      }
      seen.add(tagNumber)
      return { tagNumber, liveWeightKg }
    })

    if (nextErrors.length > 0) {
      setErrors(nextErrors)
      return null
    }
    setErrors([])
    return ownerListText(values as { tagNumber: string; liveWeightKg: number }[])
  }

  async function copyList() {
    const text = validatedText()
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied the tag list. Send it to the admin.')
    } catch {
      setStatus('Could not copy automatically. Use Download CSV instead.')
    }
  }

  function downloadCsv() {
    const text = validatedText()
    if (!text) return
    const blob = new Blob([`tag,weight_kg\n${text.replaceAll(', ', ',')}`], {
      type: 'text/csv;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${batch.replaceAll(' ', '-')}-tags.csv`
    anchor.click()
    URL.revokeObjectURL(url)
    setStatus('Downloaded the tag list.')
  }

  return (
    <div className="entry-page">
      <div className="entry-shell">
        <header className="entry-topbar">
          <div className="brand-lockup">
            <span className="brand-mark brand-mark--logo" aria-hidden="true">
              <img alt="" src="/brand/badge.png" />
            </span>
            <span className="brand-lockup__text">
              <strong>YieldTrack</strong>
              <span>Owner</span>
            </span>
          </div>
          <span className="entry-pill">Owner sheet</span>
        </header>

        <main className="entry-card">
          <p className="eyebrow">Batch details</p>
          <h1>{batch}</h1>
          <p className="entry-meta">
            {owner} · {kind} · {head} expected head
          </p>
          <p className="entry-intro">
            The admin has checked in this booking. Enter each tag and the live weight recorded on
            the farm. Send the finished list back to the admin.
          </p>

          <div className="entry-toolbar">
            <button
              className="button button--ghost button--small"
              onClick={() => setPasteOpen((open) => !open)}
              type="button"
            >
              <ClipboardPaste size={14} aria-hidden="true" />
              Paste list
            </button>
            <button className="button button--ghost button--small" onClick={addRow} type="button">
              <Plus size={14} aria-hidden="true" />
              Add row
            </button>
          </div>

          {pasteOpen ? (
            <div className="entry-paste">
              <label className="field">
                <span>Paste TAG, WEIGHT lines</span>
                <textarea
                  onChange={(event) => setPasteText(event.target.value)}
                  placeholder={'H-101, 85.5\nH-102, 91.2'}
                  rows={5}
                  value={pasteText}
                />
              </label>
              <div className="entry-paste__actions">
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

          <div className="entry-table-wrap">
            <table className="entry-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Tag</th>
                  <th>Live weight (kg)</th>
                  <th aria-label="Remove" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={index}>
                    <td>{index + 1}</td>
                    <td>
                      <input
                        aria-label={`Tag ${index + 1}`}
                        className="entry-input entry-input--tag"
                        onChange={(event) =>
                          updateRow(index, { tagNumber: event.target.value.toUpperCase() })
                        }
                        placeholder="Tag"
                        value={row.tagNumber}
                      />
                    </td>
                    <td>
                      <input
                        aria-label={`Live weight ${index + 1}`}
                        className="entry-input entry-input--weight"
                        inputMode="decimal"
                        min="0"
                        onChange={(event) => updateRow(index, { liveWeightKg: event.target.value })}
                        placeholder="kg"
                        step="0.1"
                        type="number"
                        value={row.liveWeightKg}
                      />
                    </td>
                    <td>
                      <button
                        aria-label={`Remove animal ${index + 1}`}
                        className="icon-button icon-button--small"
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

          <div className="entry-footer">
            <span>
              {rows.length} rows · {totalWeight.toFixed(1)} kg
            </span>
            <div className="entry-actions">
              <button className="button button--ghost" onClick={copyList} type="button">
                <Copy size={14} aria-hidden="true" />
                Copy list
              </button>
              <button className="button button--primary" onClick={downloadCsv} type="button">
                <Download size={14} aria-hidden="true" />
                Download CSV
              </button>
            </div>
          </div>

          {status ? <p className="entry-status">{status}</p> : null}

          <p className="entry-cloud-note">
            Online submission will connect when the cloud bridge is ready. For now, send the copied
            list or CSV to the admin, who can paste it into the batch.
          </p>
        </main>
      </div>
    </div>
  )
}
