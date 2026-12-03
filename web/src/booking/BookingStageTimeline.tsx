import { useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { BATCH_STAGES } from '../domain/stages'
import { formatDateTime } from '../domain/time'
import type { BookingStage } from './types'

export function BookingStageTimeline({ stage }: { stage: BookingStage }) {
  const [openStage, setOpenStage] = useState<number | null>(stage.currentStage)

  return (
    <ol className="booking-timeline" aria-label="Batch stages">
      {BATCH_STAGES.map((item) => {
        const done = stage.completedStages.includes(item.id)
        const current = stage.currentStage === item.id
        const open = openStage === item.id
        const state = done ? 'completed' : current ? 'current' : 'upcoming'
        const stateLabel = done ? 'Completed' : current ? 'In progress' : 'Waiting'
        const detailId = `booking-stage-detail-${item.id}`

        return (
          <li
            className="timeline__item booking-timeline__item"
            data-state={state}
            key={item.id}
          >
            <span className="timeline__marker booking-timeline__marker" aria-hidden="true">
              {done ? <Check size={11} strokeWidth={3} /> : item.id + 1}
            </span>
            <div className="timeline__body booking-timeline__body">
              <button
                aria-controls={detailId}
                aria-expanded={open}
                className="booking-timeline__trigger"
                onClick={() => setOpenStage((value) => (value === item.id ? null : item.id))}
                type="button"
              >
                <span className="timeline__heading">
                  <span className="timeline__label">{item.label}</span>
                  <span className="booking-timeline__side">
                    <span className="timeline__state">{stateLabel}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={
                        open
                          ? 'booking-timeline__chevron booking-timeline__chevron--open'
                          : 'booking-timeline__chevron'
                      }
                      size={14}
                    />
                  </span>
                </span>
                <span className="booking-timeline__hint">
                  {open ? 'Hide details' : 'View details'}
                </span>
              </button>

              {open ? (
                <div className="booking-timeline__detail" id={detailId}>
                  <p>{item.description}</p>
                  <div className="booking-timeline__meta">
                    <span>
                      <small>Status</small>
                      <strong>{stateLabel}</strong>
                    </span>
                    <span>
                      <small>Stage</small>
                      <strong>
                        {item.id + 1} of {BATCH_STAGES.length}
                      </strong>
                    </span>
                  </div>
                  {current && stage.updatedAt ? (
                    <span className="booking-timeline__updated">
                      Last batch update: {formatDateTime(stage.updatedAt)}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
