import { useEffect, useMemo, useState } from 'react'
import { ClipboardPaste, Copy, Download, Plus, Send, Trash2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useForceLightTheme } from '../lib/useForceLightTheme'
import {
  loadOwnerLink,
  ownerTokenFromLocation,
  submitOwnerAnimals,
  submitOwnerTotal,
  type OwnerAnimal,
  type OwnerLinkState,
  type OwnerWeightMode,
} from '../data/ownerRelay'
import { ownerListText, parseOwnerList } from '../domain/ownerList'
import { BATCH_STAGES, stageLabel } from '../domain/stages'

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

function rowsFromAnimals(animals: OwnerAnimal[]): Row[] {
  if (animals.length === 0) return []
  return animals.map((animal) => ({
    tagNumber: animal.tagNumber,
    liveWeightKg: String(animal.liveWeightKg),
  }))
}

export function OwnerEntryScreen() {
  useForceLightTheme()
  const [params] = useSearchParams()
  const [token] = useState(() => ownerTokenFromLocation(window.location))

  const [link, setLink] = useState<OwnerLinkState | null>(null)
  const [loading, setLoading] = useState(Boolean(token))
  const [loadError, setLoadError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const batch = link?.batchNumber ?? params.get('batch') ?? 'Owner sheet'
  const owner = link?.ownerName ?? params.get('owner') ?? 'Batch owner'
  const kind = link?.animalKind ?? params.get('kind') ?? 'Hog'
  const head = link?.headCount ?? Math.max(1, Math.min(500, Number(params.get('head')) || 1))

  const [rows, setRows] = useState<Row[]>(() => newRows(head))
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [status, setStatus] = useState<string | null>(null)
  const [mode, setMode] = useState<OwnerWeightMode>('per_tag')
  const [totalInput, setTotalInput] = useState('')

  const locked = link?.locked ?? false
  const sent = link?.used ?? false
  const totalMode = mode === 'total'

  useEffect(() => {
    if (!token) return
    let cancelled = false
    loadOwnerLink(token)
      .then((state) => {
        if (cancelled) return
        setLink(state)
        setLoadError(null)
        setMode(state.weightMode === 'total' ? 'total' : 'per_tag')
        const sum = state.animals.reduce((total, animal) => total + animal.liveWeightKg, 0)
        setTotalInput(sum > 0 ? String(Math.round(sum * 10) / 10) : '')
        const stored = state.used ? rowsFromAnimals(state.animals) : loadRows(state.batchNumber, state.headCount)
        setRows(stored.length > 0 ? stored : newRows(state.headCount))
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        setLink(null)
        setLoadError(reason instanceof Error ? reason.message : String(reason))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [token])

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

  function validatedAnimals(): OwnerAnimal[] | null {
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
    return values as OwnerAnimal[]
  }

  function validatedText(): string | null {
    const values = validatedAnimals()
    return values ? ownerListText(values) : null
  }

  async function copyList() {
    const text = validatedText()
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied the tag list.')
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

  function animalsFromTotal(total: number): OwnerAnimal[] {
    const count = Math.max(1, head)
    const each = Math.round((total / count) * 10) / 10
    const prefix = kind.trim().charAt(0).toUpperCase() || 'A'
    return Array.from({ length: count }, (_, index) => {
      const weight =
        index === count - 1
          ? Math.round((total - each * (count - 1)) * 10) / 10
          : each
      return {
        tagNumber: `${prefix}-${String(index + 1).padStart(3, '0')}`,
        liveWeightKg: weight,
      }
    })
  }

  async function sendToAdmin() {
    if (!token) return

    if (totalMode) {
      const total = Number(totalInput)
      if (!Number.isFinite(total) || total <= 0) {
        setErrors(['Enter the total live weight in kg.'])
        return
      }
      if (total < head * 0.1 || total > head * 2000) {
        setErrors([`Enter a total between ${(head * 0.1).toFixed(1)} and ${head * 2000} kg for ${head} head.`])
        return
      }

      setSubmitting(true)
      setErrors([])
      try {
        await submitOwnerTotal(token, total)
        const animals = animalsFromTotal(total)
        setLink((current) =>
          current
            ? {
                ...current,
                used: true,
                weightMode: 'total',
                animals,
                submittedAt: new Date().toISOString(),
              }
            : current,
        )
        setRows(rowsFromAnimals(animals))
        setStatus('Total weight sent. The admin will split it across the head count.')
      } catch (reason) {
        setStatus(null)
        setErrors([reason instanceof Error ? reason.message : String(reason)])
      } finally {
        setSubmitting(false)
      }
      return
    }

    const animals = validatedAnimals()
    if (!animals) return

    setSubmitting(true)
    try {
      await submitOwnerAnimals(token, animals)
      setLink((current) =>
        current
          ? {
              ...current,
              used: true,
              weightMode: 'per_tag',
              animals,
              submittedAt: new Date().toISOString(),
            }
          : current,
      )
      setStatus('Sent to the admin. You can update the list until they receive it.')
    } catch (reason) {
      setStatus(null)
      setErrors([reason instanceof Error ? reason.message : String(reason)])
    } finally {
      setSubmitting(false)
    }
  }

  const stageNumber = link ? Math.min(Math.max(link.currentStage, 0), BATCH_STAGES.length - 1) : 0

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
          <span className="entry-pill">{token ? 'Live batch link' : 'Owner sheet'}</span>
        </header>

        <main className="entry-card">
          {loading ? <p className="entry-intro">Loading your batch link…</p> : null}

          {!loading && loadError ? (
            <>
              <p className="eyebrow">Link unavailable</p>
              <h1>Ask the admin for a new link</h1>
              <div className="inline-error">
                <p>{loadError}</p>
              </div>
              <p className="entry-intro">
                Owner links are single-batch and expire. The admin can create a fresh one from the
                batch in YieldTrack.
              </p>
            </>
          ) : null}

          {!loading && !loadError ? (
            <>
              <p className="eyebrow">Batch details</p>
              <h1>{batch}</h1>
              <p className="entry-meta">
                {owner} · {kind} · {head} expected head
              </p>

              {link ? (
                <div className="entry-stage">
                  <span className="entry-pill">
                    Stage {stageNumber + 1} of {BATCH_STAGES.length}
                  </span>
                  <strong>{stageLabel(stageNumber)}</strong>
                  {link.submittedAt ? <span>List sent {new Date(link.submittedAt).toLocaleString()}</span> : null}
                </div>
              ) : null}

              <p className="entry-intro">
                The admin has checked in this booking. Enter each tag and the live weight recorded on
                the farm.
                {token ? ' Send the finished list back here.' : ' Send the finished list to the admin.'}
              </p>

              {link && locked ? (
                <p className="entry-status">
                  The admin has received this list. Ask for a new link if something needs to change.
                </p>
              ) : null}

              {token ? (
                <div className="entry-mode" role="group" aria-label="Weight entry mode">
                  <button
                    className={!totalMode ? 'entry-mode__button entry-mode__button--active' : 'entry-mode__button'}
                    disabled={locked}
                    onClick={() => {
                      setMode('per_tag')
                      setErrors([])
                      setStatus(null)
                    }}
                    type="button"
                  >
                    One weight per tag
                  </button>
                  <button
                    className={totalMode ? 'entry-mode__button entry-mode__button--active' : 'entry-mode__button'}
                    disabled={locked}
                    onClick={() => {
                      setMode('total')
                      setErrors([])
                      setStatus(null)
                    }}
                    type="button"
                  >
                    One total weight
                  </button>
                </div>
              ) : null}

              {totalMode ? (
                <div className="entry-total">
                  <label className="field">
                    <span>Total live weight for {head} head (kg)</span>
                    <input
                      aria-label="Total live weight"
                      disabled={locked}
                      inputMode="decimal"
                      min="0"
                      onChange={(event) => {
                        setTotalInput(event.target.value)
                        setStatus(null)
                      }}
                      placeholder="kg"
                      step="0.1"
                      type="number"
                      value={totalInput}
                    />
                  </label>
                  <p className="entry-total__hint">
                    The total is split evenly across {head} head and tags are generated as{' '}
                    {kind.trim().charAt(0).toUpperCase()}-001 to{' '}
                    {kind.trim().charAt(0).toUpperCase()}-{String(head).padStart(3, '0')}. Use
                    one weight per tag if each animal has its own weight.
                  </p>
                </div>
              ) : (
                <>
              <div className="entry-toolbar">
                <button
                  className="button button--ghost button--small"
                  disabled={locked}
                  onClick={() => setPasteOpen((open) => !open)}
                  type="button"
                >
                  <ClipboardPaste size={14} aria-hidden="true" />
                  Paste list
                </button>
                <button
                  className="button button--ghost button--small"
                  disabled={locked}
                  onClick={addRow}
                  type="button"
                >
                  <Plus size={14} aria-hidden="true" />
                  Add row
                </button>
              </div>

              {pasteOpen && !locked ? (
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
                            disabled={locked}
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
                            disabled={locked}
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
                            disabled={locked}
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
                </>
              )}

              {errors.length > 0 ? (
                <div className="inline-error">
                  {errors.map((error) => (
                    <p key={error}>{error}</p>
                  ))}
                </div>
              ) : null}

              <div className="entry-footer">
                <span>
                  {totalMode
                    ? `${head} head · ${(Number(totalInput) || 0).toFixed(1)} kg total`
                    : `${rows.length} rows · ${totalWeight.toFixed(1)} kg`}
                </span>
                <div className="entry-actions">
                  {!totalMode ? (
                    <button className="button button--ghost" onClick={copyList} type="button">
                      <Copy size={14} aria-hidden="true" />
                      Copy list
                    </button>
                  ) : null}
                  {token ? (
                    <button
                      className="button button--primary"
                      disabled={locked || submitting}
                      onClick={sendToAdmin}
                      type="button"
                    >
                      <Send size={14} aria-hidden="true" />
                      {submitting
                        ? 'Sending…'
                        : sent
                          ? totalMode
                            ? 'Update total'
                            : 'Update list'
                          : totalMode
                            ? 'Send total'
                            : 'Send to admin'}
                    </button>
                  ) : (
                    <button className="button button--primary" onClick={downloadCsv} type="button">
                      <Download size={14} aria-hidden="true" />
                      Download CSV
                    </button>
                  )}
                </div>
              </div>

              {status ? <p className="entry-status">{status}</p> : null}

              {link ? (
                <p className="entry-cloud-note">
                  Link expires {new Date(link.expiresAt).toLocaleDateString()}. The list locks once the
                  admin receives it.
                </p>
              ) : (
                <p className="entry-cloud-note">
                  Opened without a link. Use the link your admin sent to submit the list directly, or
                  copy/download it and send it back.
                </p>
              )}
            </>
          ) : null}
        </main>
      </div>
    </div>
  )
}
