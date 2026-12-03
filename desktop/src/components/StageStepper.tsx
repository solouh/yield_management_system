import { Check } from 'lucide-react'
import { BATCH_STAGES, stageState } from '../domain/stages'
import type { StageRecord } from '../domain/types'

export function StageStepper({ stages }: { stages: readonly StageRecord[] }) {
  return (
    <ol className="stepper" aria-label="Batch stages">
      {BATCH_STAGES.map((stage, index) => {
        const state = stageState(stages, stage.id)

        return (
          <li
            className="stepper__item"
            data-state={state}
            aria-current={state === 'current' ? 'step' : undefined}
            key={stage.id}
          >
            <span className="stepper__marker" aria-hidden="true">
              {state === 'completed' ? <Check size={11} strokeWidth={3} /> : index + 1}
            </span>
            <span className="stepper__label">{stage.label}</span>
          </li>
        )
      })}
    </ol>
  )
}
