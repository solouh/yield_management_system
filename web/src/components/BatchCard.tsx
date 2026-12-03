import { Link } from 'react-router-dom'
import { statusTone } from '../domain/batches'
import { BATCH_STAGES, currentStage, progressFor, stageLabel, stageState } from '../domain/stages'
import { formatDate, relativeTime } from '../domain/time'
import type { PublicBatch } from '../domain/types'
import { StatusPill } from './StatusPill'

export function BatchCard({ batch, now }: { batch: PublicBatch; now: Date }) {
  const progress = progressFor(batch.stages)
  const liveStage = currentStage(batch.stages)

  return (
    <Link
      className={`batch-card batch-card--${statusTone(batch.status)} batch-card--${batch.animalKind.toLowerCase()}`}
      to={`/batch/${batch.id}`}
    >
      <div className="batch-card__top">
        <div className={`batch-card__mark batch-card__mark--${batch.animalKind.toLowerCase()}`} aria-hidden="true">
          {batch.animalKind === 'Hog' ? '🐖' : '🐐'}
        </div>
        <div className="batch-card__identity">
          <span className="batch-card__number">{batch.batchNumber}</span>
          <span className="batch-card__meta">
            {batch.animalKind} · {batch.headCount} head
          </span>
        </div>
        <StatusPill status={batch.status} />
      </div>

      <div className="batch-card__stage">
        {batch.status === 'InProgress' && liveStage ? (
          <>
            <span className="batch-card__stage-name">{stageLabel(liveStage.stage)}</span>
            <span className="batch-card__step">
              Step {liveStage.stage + 1} of {BATCH_STAGES.length}
            </span>
          </>
        ) : batch.status === 'Queued' ? (
          <span className="batch-card__stage-name">Waiting for the line</span>
        ) : batch.completedAt ? (
          <span className="batch-card__stage-name">Returned {formatDate(batch.completedAt)}</span>
        ) : null}
      </div>

      <div className="stage-bars" aria-hidden="true">
        {BATCH_STAGES.map((stage) => (
          <span
            className="stage-bars__bar"
            data-state={stageState(batch.stages, stage.id)}
            key={stage.id}
          />
        ))}
      </div>
      <span className="sr-only">
        {progress.completed} of {progress.total} stages complete
      </span>

      <div className="batch-card__footer">
        <span>Received {formatDate(batch.receivedDate)}</span>
        <span>Updated {relativeTime(batch.updatedAt, now)}</span>
      </div>
    </Link>
  )
}
