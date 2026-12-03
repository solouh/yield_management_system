import { Check } from 'lucide-react'
import { BATCH_STAGES, stageState } from '../domain/stages'
import { elapsedText, formatDateTime } from '../domain/time'
import type { StageRecord } from '../domain/types'

export function StageTimeline({ stages, now }: { stages: readonly StageRecord[]; now: Date }) {
  return (
    <ol className="timeline" aria-label="Batch stages">
      {BATCH_STAGES.map((stage) => {
        const state = stageState(stages, stage.id)
        const record = stages.find((item) => item.stage === stage.id)

        return (
          <li
            className="timeline__item"
            data-state={state}
            aria-current={state === 'current' ? 'step' : undefined}
            key={stage.id}
          >
            <span className="timeline__marker" aria-hidden="true">
              {state === 'completed' ? <Check size={11} strokeWidth={3} /> : null}
            </span>
            <div className="timeline__body">
              <div className="timeline__heading">
                <span className="timeline__label">{stage.label}</span>
                <span className="timeline__state">
                  {state === 'completed'
                    ? 'Completed'
                    : state === 'current'
                      ? 'In progress'
                      : 'Waiting'}
                </span>
              </div>
              <span className="timeline__time">
                {!record
                  ? 'Not started yet'
                  : record.completedAt
                    ? `${formatDateTime(record.startedAt)} · ${elapsedText(record.startedAt, record.completedAt, now)}`
                    : `Started ${formatDateTime(record.startedAt)} · ${elapsedText(record.startedAt, null, now)} so far`}
              </span>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
