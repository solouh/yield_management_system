import { Check, LogOut, RefreshCw, TriangleAlert, Unplug } from 'lucide-react'
import type { EmployeeState, FloorStage, TabletUser } from './types'

const STAGE_LABELS = [
  'Pickup',
  'Arrival',
  'Monitor',
  'Slaughter',
  'Organ harvest',
  'Hanging',
  'Cutting & packing',
  'Frozen',
  'Returned',
]

function stageLabel(stage: number): string {
  return STAGE_LABELS[stage] ?? 'Unknown stage'
}

export function StageScreen({
  stage,
  user,
  state,
  busy,
  error,
  message,
  onAdvance,
  onLogout,
  onRefresh,
  onUnpair,
}: {
  stage: FloorStage | null
  user: TabletUser
  state: EmployeeState
  busy: boolean
  error: string | null
  message: string | null
  onAdvance: (batchId: number) => Promise<void>
  onLogout: () => void
  onRefresh: () => void
  onUnpair: () => void
}) {
  const blocked = stage ? stage.blockers.length > 0 : false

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
        {error ? <div className="notice notice--error">{error}</div> : null}
        {message ? <div className="notice notice--pending">{message}</div> : null}

        {stage ? (
          <>
            <section className="arrival-hero stage-hero">
              <p className="eyebrow">Current stage</p>
              <h1>{stageLabel(stage.currentStage)}</h1>
              <p className="arrival-hero__meta">
                {stage.batchNumber} · {stage.ownerName} · {stage.kindName}
              </p>
              <div className="arrival-hero__facts">
                <span>
                  <strong>{stage.headCount}</strong>
                  head
                </span>
                <span>
                  <strong>{stage.currentStage + 1} of 9</strong>
                  stage
                </span>
                <span>
                  <strong>{stage.completedStages.length}</strong>
                  completed
                </span>
              </div>
            </section>

            <section className="floor-card">
              <div className="floor-card__heading">
                <div>
                  <h2>Batch progress</h2>
                  <p className="muted">Only Floor staff can complete these stages.</p>
                </div>
              </div>

              <ol className="floor-stage-list">
                {STAGE_LABELS.map((label, index) => {
                  const done = stage.completedStages.includes(index)
                  const current = stage.currentStage === index
                  return (
                    <li
                      className={[
                        'floor-stage',
                        done ? 'floor-stage--done' : '',
                        current ? 'floor-stage--current' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      key={label}
                    >
                      <span className="floor-stage__marker">
                        {done ? <Check size={12} aria-hidden="true" /> : index + 1}
                      </span>
                      <span className="floor-stage__label">{label}</span>
                      <span className="floor-stage__state">
                        {done ? 'Done' : current ? 'Now' : 'Waiting'}
                      </span>
                    </li>
                  )
                })}
              </ol>
            </section>

            {blocked ? (
              <section className="floor-card stage-blockers">
                <div className="floor-card__heading">
                  <div>
                    <h2>Data still needed</h2>
                    <p className="muted">This stage cannot be completed until the list is clear.</p>
                  </div>
                  <TriangleAlert size={18} aria-hidden="true" />
                </div>
                <ul>
                  {stage.blockers.map((blocker) => (
                    <li key={blocker}>{blocker}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            <div className="stage-actions">
              <button
                className="button button--primary"
                disabled={busy || blocked}
                onClick={() => onAdvance(stage.batchId)}
                type="button"
              >
                <Check size={17} aria-hidden="true" />
                {busy ? 'Saving…' : `Complete ${stageLabel(stage.currentStage)}`}
              </button>
              <button className="button button--ghost" onClick={onRefresh} type="button">
                <RefreshCw size={15} aria-hidden="true" />
                Refresh
              </button>
            </div>
          </>
        ) : (
          <section className="floor-empty">
            <p className="eyebrow">Floor stages</p>
            <h1>No batch in progress</h1>
            <p className="muted">
              {state.offline
                ? 'The tablet cannot reach the admin PC right now. The floor stage will appear when it reconnects.'
                : 'A batch appears here after the Booking officer completes Arrival.'}
            </p>
            <button className="button button--ghost" onClick={onRefresh} type="button">
              <RefreshCw size={15} aria-hidden="true" />
              Check again
            </button>
          </section>
        )}
      </main>
    </div>
  )
}
