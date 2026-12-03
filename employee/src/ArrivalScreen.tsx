import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  HeartPulse,
  LogOut,
  RefreshCw,
  Search,
  Skull,
  Unplug,
} from 'lucide-react'
import type {
  AnimalCondition,
  CurrentArrival,
  EmployeeState,
  SaveArrivalInput,
  SubmissionReceipt,
  TabletUser,
} from './types'

function dateLabel(value: string): string {
  const date = new Date(value.includes('T') ? value : value.replace(' ', 'T'))
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function receiptTitle(status: number): string {
  if (status === 1) return 'Arrival applied'
  if (status === 2) return 'Arrival rejected'
  return 'Sent for review'
}

function weightLabel(value: number): string {
  return `${value.toFixed(1)} kg`
}

function ArrivalForm({
  current,
  busy,
  error,
  onSave,
}: {
  current: CurrentArrival
  busy: boolean
  error?: string | null
  onSave: (input: SaveArrivalInput) => Promise<void>
}) {
  const [conditions, setConditions] = useState<Record<string, AnimalCondition>>({})
  const [query, setQuery] = useState('')
  const [notes, setNotes] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const animals = current.animals
  const conditionFor = (tagNumber: string): AnimalCondition => conditions[tagNumber] ?? 'healthy'
  const healthyCount = animals.filter((animal) => conditionFor(animal.tagNumber) === 'healthy').length
  const limpingCount = animals.filter((animal) => conditionFor(animal.tagNumber) === 'limping').length
  const deadCount = animals.filter((animal) => conditionFor(animal.tagNumber) === 'dead').length
  const totalWeight = useMemo(
    () => animals.reduce((total, animal) => total + animal.liveWeightKg, 0),
    [animals],
  )
  const visible = useMemo(() => {
    const needle = query.trim().toUpperCase()
    if (!needle) return animals
    return animals.filter((animal) => animal.tagNumber.toUpperCase().includes(needle))
  }, [animals, query])

  function setCondition(tagNumber: string, condition: AnimalCondition) {
    setConditions((currentConditions) => ({ ...currentConditions, [tagNumber]: condition }))
  }

  async function save() {
    setMessage(null)
    if (animals.length === 0) {
      setMessage('The slaughterhouse has not sent the owner tag list yet.')
      return
    }

    try {
      await onSave({
        batchId: current.batchId,
        headCount: animals.length,
        deadCount,
        animals: animals.map((animal) => ({
          tagNumber: animal.tagNumber,
          liveWeightKg: animal.liveWeightKg,
          condition: conditionFor(animal.tagNumber),
        })),
        notes: notes.trim() || null,
      })
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : String(reason))
    }
  }

  return (
    <>
      <section className="arrival-hero">
        <p className="eyebrow">Current arrival</p>
        <h1>{current.batchNumber}</h1>
        <p className="arrival-hero__meta">
          {current.ownerName} · {current.kindName}
        </p>
        <div className="arrival-hero__facts">
          <span>
            <strong>{current.expectedHeadCount}</strong>
            expected head
          </span>
          <span>
            <strong>{dateLabel(current.receivedDate)}</strong>
            received
          </span>
          <span>
            <strong>{animals.length}</strong>
            tags locked
          </span>
        </div>
      </section>

      <section className="floor-card">
        <div className="floor-card__heading">
          <div>
            <h2>Owner weight list</h2>
            <p className="muted">
              Weights were recorded before pickup. Mark any tag that is limping or dead.
            </p>
          </div>
          <span className="owner-list-count">{animals.length} tags</span>
        </div>

        <label className="tag-search">
          <Search size={15} aria-hidden="true" />
          <input
            aria-label="Find tag"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a tag…"
            type="search"
            value={query}
          />
        </label>

        <div className="animal-list">
          {visible.map((animal) => {
            const condition = conditionFor(animal.tagNumber)
            return (
              <div
                className={`animal-row animal-row--arrival animal-row--${condition}`}
                key={animal.tagNumber}
              >
                <div className="animal-row__identity">
                  <span className="animal-row__tag">{animal.tagNumber}</span>
                  <span className="animal-row__weight-value">
                    {weightLabel(animal.liveWeightKg)}
                  </span>
                </div>
                <div
                  aria-label={`Condition for ${animal.tagNumber}`}
                  className="condition-group"
                  role="group"
                >
                  <button
                    aria-label={`Healthy ${animal.tagNumber}`}
                    aria-pressed={condition === 'healthy'}
                    className="condition-button condition-button--healthy"
                    onClick={() => setCondition(animal.tagNumber, 'healthy')}
                    type="button"
                  >
                    <HeartPulse size={13} aria-hidden="true" />
                    Healthy
                  </button>
                  <button
                    aria-label={`Limping ${animal.tagNumber}`}
                    aria-pressed={condition === 'limping'}
                    className="condition-button condition-button--limping"
                    onClick={() => setCondition(animal.tagNumber, 'limping')}
                    type="button"
                  >
                    <AlertTriangle size={13} aria-hidden="true" />
                    Limping
                  </button>
                  <button
                    aria-label={`Dead ${animal.tagNumber}`}
                    aria-pressed={condition === 'dead'}
                    className="condition-button condition-button--dead"
                    onClick={() => setCondition(animal.tagNumber, 'dead')}
                    type="button"
                  >
                    <Skull size={13} aria-hidden="true" />
                    Dead
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {visible.length === 0 ? (
          <p className="tag-search__empty">No tag matches “{query}”.</p>
        ) : null}
      </section>

      <section className="floor-card">
        <div className="floor-card__heading">
          <div>
            <h2>Arrival totals</h2>
            <p className="muted">Recorded on this tablet first, then sent to the office.</p>
          </div>
        </div>
        <div className="arrival-totals arrival-totals--five">
          <div>
            <span>Received</span>
            <strong>{animals.length} head</strong>
          </div>
          <div>
            <span>Healthy</span>
            <strong>{healthyCount}</strong>
          </div>
          <div>
            <span>Limping</span>
            <strong>{limpingCount}</strong>
          </div>
          <div>
            <span>Dead on arrival</span>
            <strong>{deadCount}</strong>
          </div>
          <div>
            <span>Owner live weight</span>
            <strong>{totalWeight.toFixed(1)} kg</strong>
          </div>
        </div>

        <label className="field">
          <span>Notes for the office</span>
          <textarea
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Optional"
            rows={2}
            value={notes}
          />
        </label>
      </section>

      {message || error ? <div className="notice notice--error">{message ?? error}</div> : null}

      <button
        className="button button--primary button--wide save-arrival"
        disabled={busy}
        onClick={save}
        type="button"
      >
        <Check size={18} aria-hidden="true" />
        {busy ? 'Saving…' : 'Save arrival'}
      </button>
    </>
  )
}

export function ArrivalScreen({
  state,
  user,
  submissionId,
  receipt,
  busy = false,
  error,
  onSave,
  onRetry,
  onReset,
  onLogout,
  onUnpair,
}: {
  state: EmployeeState
  user: TabletUser
  submissionId: string | null
  receipt: SubmissionReceipt | null
  busy?: boolean
  error?: string | null
  onSave: (input: SaveArrivalInput) => Promise<void>
  onRetry: () => Promise<void>
  onReset: () => void
  onLogout: () => void
  onUnpair: () => void
}) {
  const current = state.current

  return (
    <div className="floor-app">
      <header className="floor-topbar">
        <div className="brand-lockup">
          <span className="brand-mark brand-mark--logo" aria-hidden="true">
            <img alt="" src="/brand/badge.png" />
          </span>
          <span className="brand-lockup__text">
            <strong>YieldTrack</strong>
            <span>Floor</span>
          </span>
        </div>
        <div className="floor-topbar__actions">
          <span className="floor-user" title={user.username}>
            {user.displayName}
          </span>
          <span className={`sync-chip ${state.offline ? 'sync-chip--offline' : 'sync-chip--online'}`}>
            {state.offline ? 'Offline' : 'Synced'}
          </span>
          <button aria-label="Lock tablet" className="icon-button" onClick={onLogout} type="button">
            <LogOut size={16} aria-hidden="true" />
          </button>
          <button aria-label="Unpair tablet" className="icon-button" onClick={onUnpair} type="button">
            <Unplug size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="floor-content">
        {state.pendingCount > 0 ? (
          <div className="notice notice--pending">
            <RefreshCw size={15} aria-hidden="true" />
            <span>
              {state.pendingCount} saved {state.pendingCount === 1 ? 'arrival' : 'arrivals'} waiting
              to send.
            </span>
            <button className="button button--tiny" onClick={onRetry} type="button">
              Retry
            </button>
          </div>
        ) : null}

        {receipt || submissionId ? (
          <section className={`receipt-card receipt-card--${receipt?.status ?? 0}`}>
            <p className="eyebrow">Arrival submission</p>
            <h1>{receipt ? receiptTitle(receipt.status) : 'Saved on tablet'}</h1>
            <p className="muted">
              {receipt
                ? receipt.status === 0
                  ? 'The Booking officer has received it and will review the arrival.'
                  : receipt.status === 1
                    ? 'The Booking officer approved the arrival into the batch.'
                    : receipt.reviewNote ?? 'The Booking officer rejected this arrival.'
                : 'No connection to the admin PC. The arrival is safe on this tablet and will sync when the shop Wi-Fi returns.'}
            </p>
            {receipt?.status === 2 ? (
              <button className="button button--ghost" onClick={onReset} type="button">
                Record arrival again
              </button>
            ) : null}
          </section>
        ) : current ? (
          <ArrivalForm
            busy={busy}
            current={current}
            error={error}
            key={current.batchId}
            onSave={onSave}
          />
        ) : (
          <section className="floor-empty">
            <p className="eyebrow">Arrival</p>
            <h1>No batch waiting</h1>
            <p className="muted">
              {state.offline
                ? 'The tablet cannot reach the admin PC right now. Saved arrivals will sync when it reconnects.'
                : 'The Booking officer has not moved a batch to the Arrival stage yet.'}
            </p>
            <button className="button button--ghost" onClick={onRetry} type="button">
              <RefreshCw size={15} aria-hidden="true" />
              Check again
            </button>
          </section>
        )}
      </main>
    </div>
  )
}
