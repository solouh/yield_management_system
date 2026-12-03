import { parseTimestamp } from './time'
import type { InspectionStatus, StageRecord } from './types'

export interface BatchStage {
  id: number
  key: string
  label: string
  shortLabel: string
}

/** Stable stage numbers shared with the WPF app. Never renumber. */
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

export interface InspectionSummary {
  total: number
  passed: number
  segregated: number
  deadOnArrival: number
  pending: number
  flagged: number
}

export function stageLabel(stage: number): string {
  return BATCH_STAGES.find((item) => item.id === stage)?.label ?? 'Unknown stage'
}

export function nextStage(stage: number): number | null {
  const index = BATCH_STAGES.findIndex((item) => item.id === stage)
  return index >= 0 && index < BATCH_STAGES.length - 1 ? BATCH_STAGES[index + 1].id : null
}

export function previousStage(stage: number): number | null {
  const index = BATCH_STAGES.findIndex((item) => item.id === stage)
  return index > 0 ? BATCH_STAGES[index - 1].id : null
}

export function currentStage(records: readonly StageRecord[]): StageRecord | null {
  return (
    [...records]
      .filter((record) => record.completedAt === null)
      .sort((a, b) => a.stage - b.stage)[0] ?? null
  )
}

export function lastRecordedStage(records: readonly StageRecord[]): StageRecord | null {
  return [...records].sort((a, b) => b.stage - a.stage)[0] ?? null
}

export function elapsedMinutes(record: StageRecord, now: Date): number {
  const start = parseTimestamp(record.startedAt).getTime()
  const end = record.completedAt ? parseTimestamp(record.completedAt).getTime() : now.getTime()
  return Math.max(0, Math.floor((end - start) / 60_000))
}

export function stageState(records: readonly StageRecord[], stageId: number): StageState {
  const record = records.find((item) => item.stage === stageId)

  if (!record) {
    return 'upcoming'
  }

  return record.completedAt === null ? 'current' : 'completed'
}

export function progressFor(records: readonly StageRecord[]): BatchProgress {
  const total = BATCH_STAGES.length
  const completed = records.filter((record) => record.completedAt !== null).length
  const open = currentStage(records)

  return {
    completed,
    total,
    currentStep: open ? open.stage + 1 : completed === total ? total : null,
    percent: Math.round((completed / total) * 100),
  }
}

export function summarizeInspection(
  animals: readonly { inspectionStatus: InspectionStatus }[],
): InspectionSummary {
  const summary: InspectionSummary = {
    total: animals.length,
    passed: 0,
    segregated: 0,
    deadOnArrival: 0,
    pending: 0,
    flagged: 0,
  }

  for (const animal of animals) {
    switch (animal.inspectionStatus) {
      case 1:
        summary.passed += 1
        break
      case 2:
        summary.segregated += 1
        break
      case 3:
        summary.deadOnArrival += 1
        break
      default:
        summary.pending += 1
    }
  }

  summary.flagged = summary.segregated + summary.deadOnArrival
  return summary
}
