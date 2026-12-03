import type { StageRecord } from './types'

export interface BatchStage {
  id: number
  key: string
  label: string
  shortLabel: string
  description: string
}

/** Stable stage numbers shared with the desktop app. Never renumber. */
export const BATCH_STAGES: readonly BatchStage[] = [
  {
    id: 0,
    key: 'pickup',
    label: 'Pickup',
    shortLabel: 'Pickup',
    description: 'Your animals are collected from the farm and checked against the booking.',
  },
  {
    id: 1,
    key: 'arrival',
    label: 'Arrival',
    shortLabel: 'Arrival',
    description: 'The truck is received at the slaughterhouse and the head count is checked in.',
  },
  {
    id: 2,
    key: 'monitor',
    label: 'Monitor',
    shortLabel: 'Monitor',
    description: 'The animals are rested and watched before slaughter.',
  },
  {
    id: 3,
    key: 'slaughter',
    label: 'Slaughter',
    shortLabel: 'Slaughter',
    description: 'The slaughter line runs and each animal is inspected.',
  },
  {
    id: 4,
    key: 'yieldHarvest',
    label: 'Organ harvest',
    shortLabel: 'Harvest',
    description: 'Edible organs are collected and recorded for your batch.',
  },
  {
    id: 5,
    key: 'hanging',
    label: 'Hanging',
    shortLabel: 'Hanging',
    description: 'Carcasses are hung to chill before cutting.',
  },
  {
    id: 6,
    key: 'cuttingPacking',
    label: 'Cutting & packing',
    shortLabel: 'Cutting',
    description: 'Carcasses are cut to your order, weighed and packed.',
  },
  {
    id: 7,
    key: 'frozen',
    label: 'Frozen',
    shortLabel: 'Frozen',
    description: 'Packed cuts are frozen and held ready for collection.',
  },
  {
    id: 8,
    key: 'returned',
    label: 'Returned',
    shortLabel: 'Returned',
    description: 'Your packed order is ready for collection or has been returned.',
  },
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
