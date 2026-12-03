import type { StageRecord } from './types'

export interface BatchStage {
  id: number
  key: string
  label: string
  shortLabel: string
}

/** Stable stage numbers shared with the desktop app. Never renumber. */
export const BATCH_STAGES: readonly BatchStage[] = [
  { id: 0, key: 'pickup', label: 'Pickup', shortLabel: 'Pickup' },
  { id: 1, key: 'arrival', label: 'Arrival', shortLabel: 'Arrival' },
  { id: 2, key: 'monitor', label: 'Monitor', shortLabel: 'Monitor' },
  { id: 3, key: 'slaughter', label: 'Slaughter', shortLabel: 'Slaughter' },
  { id: 4, key: 'yieldHarvest', label: 'Organ harvest', shortLabel: 'Harvest' },
  { id: 5, key: 'hanging', label: 'Hanging', shortLabel: 'Hanging' },
  { id: 6, key: 'cuttingPacking', label: 'Cutting & packing', shortLabel: 'Cutting' },
  { id: 7, key: 'frozen', label: 'Frozen', shortLabel: 'Frozen' },
  { id: 8, key: 'returned', label: 'Returned', shortLabel: 'Returned' },
]

export type StageState = 'completed' | 'current' | 'upcoming'

export interface BatchProgress {
  completed: number
  total: number
  currentStep: number | null
  percent: number
}

export function stageLabel(stage: number): string {
  return BATCH_STAGES.find((item) => item.id === stage)?.label ?? 'Unknown stage'
}

export function currentStage(stages: readonly StageRecord[]): StageRecord | null {
  const open = stages
    .filter((stage) => stage.completedAt === null)
    .sort((a, b) => a.stage - b.stage)

  return open[0] ?? null
}

export function lastRecordedStage(stages: readonly StageRecord[]): StageRecord | null {
  return [...stages].sort((a, b) => b.stage - a.stage)[0] ?? null
}

export function stageState(stages: readonly StageRecord[], stageId: number): StageState {
  const record = stages.find((stage) => stage.stage === stageId)

  if (!record) {
    return 'upcoming'
  }

  return record.completedAt === null ? 'current' : 'completed'
}

export function progressFor(stages: readonly StageRecord[]): BatchProgress {
  const total = BATCH_STAGES.length
  const completed = stages.filter((stage) => stage.completedAt !== null).length
  const open = currentStage(stages)

  return {
    completed,
    total,
    currentStep: open ? open.stage + 1 : completed === total ? total : null,
    percent: Math.round((completed / total) * 100),
  }
}
