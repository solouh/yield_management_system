import { describe, expect, it } from 'vitest'
import { filterBatches, statusLabel, statusTone } from './batches'
import type { PublicBatch } from './types'

const batch = (overrides: Partial<PublicBatch>): PublicBatch => ({
  id: 'batch-1',
  batchNumber: 'B-2026-0001',
  ownerId: 'owner-1',
  ownerName: 'Green Valley Farm',
  animalKind: 'Hog',
  headCount: 10,
  receivedDate: '2026-12-01T08:00:00',
  status: 'Queued',
  stages: [],
  updatedAt: '2026-12-03T09:00:00',
  completedAt: null,
  ...overrides,
})

describe('statusLabel', () => {
  it('uses owner-friendly wording', () => {
    expect(statusLabel('Queued')).toBe('In queue')
    expect(statusLabel('InProgress')).toBe('On the line')
    expect(statusLabel('Completed')).toBe('Returned')
    expect(statusLabel('Cancelled')).toBe('Cancelled')
  })
})

describe('statusTone', () => {
  it('maps each status to a visual tone', () => {
    expect(statusTone('Queued')).toBe('neutral')
    expect(statusTone('InProgress')).toBe('accent')
    expect(statusTone('Completed')).toBe('success')
    expect(statusTone('Cancelled')).toBe('danger')
  })
})

describe('filterBatches', () => {
  const onLine = batch({
    id: 'on-line',
    batchNumber: 'B-2026-0007',
    status: 'InProgress',
    receivedDate: '2026-12-03T06:40:00',
  })
  const queuedFirst = batch({
    id: 'queued-first',
    batchNumber: 'B-2026-0008',
    status: 'Queued',
    receivedDate: '2026-12-02T09:00:00',
  })
  const queuedLater = batch({
    id: 'queued-later',
    batchNumber: 'B-2026-0009',
    status: 'Queued',
    receivedDate: '2026-12-03T09:30:00',
  })
  const returned = batch({
    id: 'returned',
    batchNumber: 'B-2026-0006',
    status: 'Completed',
    completedAt: '2026-12-02T16:00:00',
  })
  const cancelled = batch({ id: 'cancelled', status: 'Cancelled' })

  it('puts the batch on the line first, then queued batches oldest first', () => {
    expect(
      filterBatches([queuedLater, returned, queuedFirst, onLine, cancelled], 'active').map(
        (item) => item.id,
      ),
    ).toEqual(['on-line', 'queued-first', 'queued-later'])
  })

  it('lists returned batches newest first', () => {
    const older = batch({
      id: 'older',
      status: 'Completed',
      completedAt: '2026-11-30T12:00:00',
    })

    expect(filterBatches([older, returned, onLine], 'completed').map((item) => item.id)).toEqual([
      'returned',
      'older',
    ])
  })
})
