import { Check, ChevronRight, Package, Play, Scale, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { StageStepper } from '../components/StageStepper'
import { StatusPill } from '../components/StatusPill'
import type { BatchOverview, DashboardData } from '../data/types'
import { progressFor, stageLabel } from '../domain/stages'
import { elapsedText, formatDate, relativeTime } from '../domain/time'
import { BatchStatus, WeightUnit } from '../domain/types'
import { formatWeight, formatWeightNumber } from '../domain/weightUnits'
import { stagesFromOverview } from '../display'
import { percent } from '../domain/yield'

function BatchQueueRow({ batch, position }: { batch: BatchOverview; position: number }) {
  return (
    <div className="queue-row">
      <span className="queue-row__position">{position}</span>
      <div className="queue-row__identity">
        <Link className="row-link" to={`/batches/${batch.id}`}>
          {batch.batchNumber}
        </Link>
        <span className="muted">
          {batch.ownerName} · {batch.kindName} · {batch.headCount} head
        </span>
      </div>
      <div className="queue-row__meta">
        <StatusPill status={batch.status} />
        <span className="muted">Received {formatDate(batch.receivedDate)}</span>
      </div>
    </div>
  )
}

function CompletedRow({ batch, now }: { batch: BatchOverview; now: Date }) {
  return (
    <div className="recent-row">
      <div>
        <Link className="row-link" to={`/batches/${batch.id}`}>
          {batch.batchNumber}
        </Link>
        <span className="muted">
          {batch.ownerName} · {batch.kindName}
        </span>
      </div>
      <div className="recent-row__meta">
        <strong>{formatWeightNumber(batch.cutWeightKg, WeightUnit.Kilograms)} kg</strong>
        <span className="muted">{relativeTime(batch.completedAt ?? batch.updatedAt, now)}</span>
      </div>
    </div>
  )
}

export function DashboardScreen({
  data,
  now,
  onStartBatch,
  onAdvanceStage,
  busy = false,
  actionMessage,
  actionError,
}: {
  data: DashboardData
  now: Date
  onStartBatch?: (id: number) => Promise<void> | void
  onAdvanceStage?: (id: number) => Promise<void> | void
  busy?: boolean
  actionMessage?: string | null
  actionError?: string | null
}) {
  const active = data.active
  const activeStages = active ? stagesFromOverview(active) : []
  const progress = progressFor(activeStages)
  const today = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now)

  return (
    <div className="page">
      <PageHeader
        description={`${data.operationName} · ${today}`}
        eyebrow={active ? 'Batch on the line' : 'Line is free'}
        title="Dashboard"
      />

      {actionMessage ? <div className="inline-success">{actionMessage}</div> : null}
      {actionError ? <div className="inline-error">{actionError}</div> : null}

      <div className="dashboard-grid">
        <div className="dashboard-grid__main">
          {active ? (
            <section className="active-batch">
              <div className="active-batch__top">
                <div>
                  <p className="eyebrow">On the line now</p>
                  <h2>{active.batchNumber}</h2>
                  <p className="active-batch__subtitle">
                    {active.ownerName} · {active.kindName} · {active.headCount} head
                  </p>
                </div>
                <StatusPill status={active.status} />
              </div>

              <div className="active-batch__stage">
                <div>
                  <span className="active-batch__label">Current stage</span>
                  <strong>{stageLabel(active.currentStage ?? 0)}</strong>
                </div>
                <div className="active-batch__stage-meta">
                  <span>
                    Step {progress.currentStep ?? progress.completed} of {progress.total}
                  </span>
                  <span>
                    {active.currentStageStartedAt
                      ? `${elapsedText(active.currentStageStartedAt, null, now)} in this stage`
                      : 'Not started'}
                  </span>
                </div>
              </div>

              <StageStepper stages={activeStages} />

              <div className="active-batch__metrics">
                <div>
                  <Scale size={15} aria-hidden="true" />
                  <span>Live</span>
                  <strong>{formatWeight(active.liveWeightKg, WeightUnit.Kilograms)}</strong>
                </div>
                <div>
                  <Scale size={15} aria-hidden="true" />
                  <span>Carcass</span>
                  <strong>{formatWeight(active.carcassWeightKg, WeightUnit.Kilograms)}</strong>
                </div>
                <div>
                  <Scale size={15} aria-hidden="true" />
                  <span>Cuts</span>
                  <strong>{formatWeight(active.cutWeightKg, WeightUnit.Kilograms)}</strong>
                </div>
                <div>
                  <Package size={15} aria-hidden="true" />
                  <span>Packages</span>
                  <strong>{active.packages}</strong>
                </div>
                <div>
                  <span>Carcass yield</span>
                  <strong>{percent(active.carcassWeightKg, active.liveWeightKg)}%</strong>
                </div>
              </div>

              <div className="active-batch__footer">
                <span className="muted">Updated {relativeTime(active.updatedAt, now)}</span>
                <div className="active-batch__actions">
                  <Link
                    aria-label={`Open ${active.batchNumber}`}
                    className="button button--ghost"
                    to={`/batches/${active.id}`}
                  >
                    Open batch
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                  {onAdvanceStage ? (
                    <button
                      className="button button--primary"
                      disabled={busy}
                      onClick={() => onAdvanceStage(active.id)}
                      type="button"
                    >
                      <Check size={16} aria-hidden="true" />
                      Complete stage
                    </button>
                  ) : null}
                </div>
              </div>
            </section>
          ) : (
            <section className="line-free">
              <p className="eyebrow">Line free</p>
              <h2>No batch is on the line</h2>
              <p className="muted">Start the first queued batch when the floor is ready.</p>
              {data.queue.length > 0 && onStartBatch ? (
                <button
                  className="button button--primary line-free__action"
                  disabled={busy}
                  onClick={() => onStartBatch(data.queue[0].id)}
                  type="button"
                >
                  <Play size={16} aria-hidden="true" />
                  Start {data.queue[0].batchNumber}
                </button>
              ) : null}
            </section>
          )}

          <section className="panel">
            <div className="panel__heading">
              <h2>Waiting queue</h2>
              <span className="muted">{data.queue.length} waiting</span>
            </div>
            {data.queue.length > 0 ? (
              <div className="queue-list">
                {data.queue.map((batch, index) => (
                  <BatchQueueRow batch={batch} key={batch.id} position={index + 1} />
                ))}
              </div>
            ) : (
              <p className="muted">The queue is empty.</p>
            )}
          </section>
        </div>

        <div className="dashboard-grid__side">
          <section className="panel panel--arrivals">
            <div className="panel__heading">
              <h2>Tablet arrivals</h2>
              <span className="muted">
                {data.pendingSubmissions === 0
                  ? 'Nothing waiting'
                  : `${data.pendingSubmissions} waiting`}
              </span>
            </div>
            <p className="muted">
              {data.pendingSubmissions === 0
                ? 'No new arrival submissions from the floor.'
                : 'The floor tablet has arrival data waiting for review.'}
            </p>
            <Link className="arrivals-link" to="/arrivals">
              Open tablet inbox
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
          </section>

          <section className="panel">
            <div className="panel__heading">
              <h2>Expiry watch</h2>
              <span className="muted">Next 7 days</span>
            </div>
            {data.expiringSoon.length > 0 ? (
              <div className="expiry-list">
                {data.expiringSoon.map((alert) => (
                  <div className="expiry-row" key={alert.lineId}>
                    <span className="expiry-row__icon">
                      <TriangleAlert size={15} aria-hidden="true" />
                    </span>
                    <div className="expiry-row__body">
                      <strong>{alert.cutName}</strong>
                      <span className="muted">
                        {alert.batchNumber} · {alert.ownerName}
                      </span>
                    </div>
                    <span className="expiry-row__days">
                      {alert.daysLeft < 0
                        ? `${Math.abs(alert.daysLeft)} days overdue`
                        : alert.daysLeft === 0
                          ? 'Today'
                          : `${alert.daysLeft} ${alert.daysLeft === 1 ? 'day' : 'days'} left`}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Nothing expiring in the next week.</p>
            )}
          </section>

          <section className="panel">
            <div className="panel__heading">
              <h2>Recent returns</h2>
              <span className="muted">Last 5</span>
            </div>
            {data.recentCompleted.length > 0 ? (
              <div className="recent-list">
                {data.recentCompleted.map((batch) => (
                  <CompletedRow batch={batch} key={batch.id} now={now} />
                ))}
              </div>
            ) : (
              <p className="muted">No returned batches yet.</p>
            )}
          </section>

          <section className="panel panel--muted">
            <div className="panel__heading">
              <h2>Floor note</h2>
            </div>
            <p className="muted">
              One batch runs at a time. The next queued batch can start only after the current
              batch is returned.
            </p>
            <div className="queue-legend">
              <StatusPill status={BatchStatus.Queued} />
              <StatusPill status={BatchStatus.InProgress} />
              <StatusPill status={BatchStatus.Completed} />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
