import { describe, expect, it } from 'vitest'
import {
  BATCH_STAGES,
  currentStage,
  lastRecordedStage,
  progressFor,
  stageLabel,
  stageState,
} from './stages'
import type { StageRecord } from './types'

const record = (stage: number, startedAt: string, completedAt: string | null): StageRecord => ({
  stage,
  startedAt,
  completedAt,
})

describe('BATCH_STAGES', () => {
  it('keeps the nine stable stage numbers in process order', () => {
    expect(BATCH_STAGES.map((stage) => stage.id)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('labels the final stage the way the desktop app does', () => {
    expect(stageLabel(8)).toBe('Returned')
    expect(stageLabel(4)).toBe('Organ harvest')
    expect(stageLabel(6)).toBe('Cutting & packing')
  })
})

describe('currentStage', () => {
  it('returns the open stage when one exists', () => {
    const stages = [
      record(0, '2026-12-03T06:40:00', '2026-12-03T07:10:00'),
      record(1, '2026-12-03T07:10:00', '2026-12-03T07:45:00'),
      record(2, '2026-12-03T07:45:00', null),
    ]

    expect(currentStage(stages)?.stage).toBe(2)
  })

  it('returns null when every recorded stage is closed', () => {
    const stages = [record(0, '2026-12-03T06:40:00', '2026-12-03T07:10:00')]

    expect(currentStage(stages)).toBeNull()
  })
})

describe('lastRecordedStage', () => {
  it('returns the furthest stage even when it is completed', () => {
    const stages = [
      record(0, '2026-12-03T06:40:00', '2026-12-03T07:10:00'),
      record(1, '2026-12-03T07:10:00', '2026-12-03T07:45:00'),
    ]

    expect(lastRecordedStage(stages)?.stage).toBe(1)
  })
})

describe('stageState', () => {
  const stages = [
    record(0, '2026-12-03T06:40:00', '2026-12-03T07:10:00'),
    record(1, '2026-12-03T07:10:00', null),
  ]

  it('marks closed stages as completed', () => {
    expect(stageState(stages, 0)).toBe('completed')
  })

  it('marks the open stage as current', () => {
    expect(stageState(stages, 1)).toBe('current')
  })

  it('marks later stages as upcoming', () => {
    expect(stageState(stages, 2)).toBe('upcoming')
  })
})

describe('progressFor', () => {
  it('counts closed stages out of nine', () => {
    const progress = progressFor([
      record(0, '2026-12-03T06:40:00', '2026-12-03T07:10:00'),
      record(1, '2026-12-03T07:10:00', '2026-12-03T07:45:00'),
      record(2, '2026-12-03T07:45:00', null),
    ])

    expect(progress).toEqual({ completed: 2, total: 9, currentStep: 3, percent: 22 })
  })

  it('shows no step for an untouched queued batch', () => {
    expect(progressFor([])).toEqual({ completed: 0, total: 9, currentStep: null, percent: 0 })
  })

  it('finishes at nine of nine when the batch is returned', () => {
    const stages = BATCH_STAGES.map((stage) =>
      record(stage.id, '2026-12-01T08:00:00', '2026-12-01T09:00:00'),
    )

    expect(progressFor(stages)).toEqual({ completed: 9, total: 9, currentStep: 9, percent: 100 })
  })
})
