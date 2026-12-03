import { describe, expect, it } from 'vitest'
import {
  BATCH_STAGES,
  currentStage,
  elapsedMinutes,
  lastRecordedStage,
  nextStage,
  previousStage,
  progressFor,
  summarizeInspection,
} from './stages'
import { InspectionStatus, type Animal, type StageRecord } from './types'

const record = (stage: number, startedAt: string, completedAt: string | null): StageRecord => ({
  stage,
  startedAt,
  completedAt,
})

describe('stage order', () => {
  it('matches the slaughter flow', () => {
    expect(BATCH_STAGES.map((stage) => stage.id)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect(BATCH_STAGES[4].label).toBe('Organ harvest')
    expect(BATCH_STAGES[8].label).toBe('Returned')
  })

  it('stops at both ends', () => {
    expect(nextStage(0)).toBe(1)
    expect(nextStage(6)).toBe(7)
    expect(nextStage(8)).toBeNull()
    expect(previousStage(6)).toBe(5)
    expect(previousStage(0)).toBeNull()
  })
})

describe('current and last stage', () => {
  it('uses the open record', () => {
    const stages = [
      record(0, '2026-11-29T10:00:00', '2026-11-29T10:30:00'),
      record(1, '2026-11-29T10:30:00', '2026-11-29T11:00:00'),
      record(2, '2026-11-29T11:00:00', '2026-11-29T11:30:00'),
      record(3, '2026-11-29T11:30:00', null),
    ]

    expect(currentStage(stages)?.stage).toBe(3)
    expect(lastRecordedStage(stages)?.stage).toBe(3)
  })

  it('returns null when every record is closed', () => {
    const stages = [
      record(0, '2026-11-29T10:00:00', '2026-11-29T10:30:00'),
      record(8, '2026-11-29T16:00:00', '2026-11-29T16:30:00'),
    ]

    expect(currentStage(stages)).toBeNull()
    expect(lastRecordedStage(stages)?.stage).toBe(8)
  })
})

describe('elapsedMinutes', () => {
  it('uses now for an open stage', () => {
    const started = new Date(2026, 10, 29, 10, 0, 0)
    const stages = [record(0, '2026-11-29T10:00:00', null)]

    expect(elapsedMinutes(stages[0], new Date(started.getTime() + 4 * 60 * 60 * 1000))).toBe(240)
  })

  it('uses completion for a closed stage', () => {
    const stages = [record(1, '2026-11-29T10:00:00', '2026-11-29T16:00:00')]

    expect(elapsedMinutes(stages[0], new Date(2026, 10, 30, 10, 0, 0))).toBe(360)
  })
})

describe('summarizeInspection', () => {
  it('counts flagged animals', () => {
    const animals = [
      { inspectionStatus: InspectionStatus.Passed },
      { inspectionStatus: InspectionStatus.Passed },
      { inspectionStatus: InspectionStatus.Segregated },
      { inspectionStatus: InspectionStatus.DeadOnArrival },
      { inspectionStatus: InspectionStatus.Pending },
    ] as Animal[]

    expect(summarizeInspection(animals)).toEqual({
      total: 5,
      passed: 2,
      segregated: 1,
      deadOnArrival: 1,
      pending: 1,
      flagged: 2,
    })
  })
})

describe('progressFor', () => {
  it('counts closed stages out of nine', () => {
    expect(
      progressFor([
        record(0, '2026-11-29T10:00:00', '2026-11-29T10:30:00'),
        record(1, '2026-11-29T10:30:00', '2026-11-29T11:00:00'),
        record(2, '2026-11-29T11:00:00', null),
      ]),
    ).toEqual({ completed: 2, total: 9, currentStep: 3, percent: 22 })
  })
})
