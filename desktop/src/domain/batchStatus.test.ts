import { describe, expect, it } from 'vitest'
import { statusLabel, statusTone } from './batchStatus'
import { BatchStatus } from './types'

describe('batch status', () => {
  it('uses staff-facing labels', () => {
    expect(statusLabel(BatchStatus.Queued)).toBe('Queued')
    expect(statusLabel(BatchStatus.InProgress)).toBe('In progress')
    expect(statusLabel(BatchStatus.Completed)).toBe('Completed')
    expect(statusLabel(BatchStatus.Cancelled)).toBe('Cancelled')
  })

  it('maps each status to a visual tone', () => {
    expect(statusTone(BatchStatus.Queued)).toBe('neutral')
    expect(statusTone(BatchStatus.InProgress)).toBe('accent')
    expect(statusTone(BatchStatus.Completed)).toBe('success')
    expect(statusTone(BatchStatus.Cancelled)).toBe('danger')
  })
})
