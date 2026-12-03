import { ArrowLeft, Clock3, Package, Scale } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StageTimeline } from '../components/StageTimeline'
import { StatusPill } from '../components/StatusPill'
import { BATCH_STAGES, currentStage, progressFor, stageLabel } from '../domain/stages'
import { elapsedText, formatDate, formatDateTime, relativeTime } from '../domain/time'
import type { PublicBatch } from '../domain/types'

export function BatchDetailScreen({ batch, now }: { batch: PublicBatch; now: Date }) {
  const progress = progressFor(batch.stages)
  const liveStage = currentStage(batch.stages)
  const summary = batch.summary

  return (
    <div className="screen">
      <Link className="back-link" to="/">
        <ArrowLeft size={16} aria-hidden="true" />
        All batches
      </Link>

      <header className="detail-head">
        <div>
          <p className="eyebrow">Batch record</p>
          <h1>{batch.batchNumber}</h1>
          <p className="muted">
            {batch.animalKind} · {batch.headCount} head · Received {formatDate(batch.receivedDate)}
          </p>
        </div>
        <StatusPill status={batch.status} />
      </header>

      <section className={`live-card live-card--${batch.status.toLowerCase()}`}>
        {batch.status === 'InProgress' && liveStage ? (
          <>
            <p className="eyebrow eyebrow--on-accent">Now on the line</p>
            <h2>{stageLabel(liveStage.stage)}</h2>
            <p className="live-card__step">
              Step {liveStage.stage + 1} of {BATCH_STAGES.length} · {progress.percent}% complete
            </p>
            <div className="live-card__meta">
              <span>
                <Clock3 size={15} aria-hidden="true" />
                {elapsedText(liveStage.startedAt, null, now)} in this stage
              </span>
              <span>Last updated {relativeTime(batch.updatedAt, now)}</span>
            </div>
          </>
        ) : batch.status === 'Queued' ? (
          <>
            <p className="eyebrow">In queue</p>
            <h2>Waiting for the line</h2>
            <p className="live-card__step">
              We will start as soon as the batch ahead of yours is returned.
            </p>
            <div className="live-card__meta">
              <span>Last updated {relativeTime(batch.updatedAt, now)}</span>
            </div>
          </>
        ) : batch.status === 'Completed' ? (
          <>
            <p className="eyebrow eyebrow--on-success">Returned to you</p>
            <h2>Batch complete</h2>
            <p className="live-card__step">
              {batch.completedAt
                ? `Closed ${formatDateTime(batch.completedAt)}`
                : 'All nine stages are complete.'}
            </p>
            <div className="live-card__meta">
              <span>Last updated {relativeTime(batch.updatedAt, now)}</span>
            </div>
          </>
        ) : (
          <>
            <p className="eyebrow">Cancelled</p>
            <h2>This batch was cancelled</h2>
            <p className="live-card__step">Contact the slaughterhouse if you need details.</p>
          </>
        )}
      </section>

      {summary ? (
        <section className="panel">
          <div className="panel__heading">
            <h2>Batch summary</h2>
            <span className="muted">Final weights</span>
          </div>
          <div className="stats">
            <div className="stat">
              <Scale size={16} aria-hidden="true" />
              <span className="stat__label">Live weight</span>
              <strong>{summary.liveWeightKg} kg</strong>
            </div>
            <div className="stat">
              <Scale size={16} aria-hidden="true" />
              <span className="stat__label">Carcass</span>
              <strong>{summary.carcassWeightKg} kg</strong>
            </div>
            <div className="stat">
              <Scale size={16} aria-hidden="true" />
              <span className="stat__label">Cuts</span>
              <strong>{summary.cutWeightKg} kg</strong>
            </div>
            <div className="stat">
              <Package size={16} aria-hidden="true" />
              <span className="stat__label">Packages</span>
              <strong>{summary.packages}</strong>
            </div>
          </div>
        </section>
      ) : null}

      <section className="panel">
        <div className="panel__heading">
          <h2>Process</h2>
          <span className="muted">
            {progress.completed} of {progress.total} stages
          </span>
        </div>
        <StageTimeline stages={batch.stages} now={now} />
      </section>

      <p className="screen__footnote">
        Something look wrong? Call the shop and quote {batch.batchNumber}.
      </p>
    </div>
  )
}
