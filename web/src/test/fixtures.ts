import type { PublicBatch } from '../domain/types'

export const testNow = new Date('2026-12-03T10:00:00')

export const activeBatch: PublicBatch = {
  id: 'b-0007',
  batchNumber: 'B-2026-0007',
  ownerId: 'owner-1',
  ownerName: 'Green Valley Farm',
  animalKind: 'Hog',
  headCount: 12,
  receivedDate: '2026-12-03T06:40:00',
  status: 'InProgress',
  stages: [
    { stage: 0, startedAt: '2026-12-03T06:40:00', completedAt: '2026-12-03T07:10:00' },
    { stage: 1, startedAt: '2026-12-03T07:10:00', completedAt: '2026-12-03T07:45:00' },
    { stage: 2, startedAt: '2026-12-03T07:45:00', completedAt: '2026-12-03T08:10:00' },
    { stage: 3, startedAt: '2026-12-03T08:10:00', completedAt: '2026-12-03T08:55:00' },
    { stage: 4, startedAt: '2026-12-03T08:55:00', completedAt: '2026-12-03T09:05:00' },
    { stage: 5, startedAt: '2026-12-03T09:05:00', completedAt: '2026-12-03T09:30:00' },
    { stage: 6, startedAt: '2026-12-03T09:30:00', completedAt: null },
  ],
  updatedAt: '2026-12-03T09:56:00',
  completedAt: null,
}

export const queuedBatch: PublicBatch = {
  id: 'b-0008',
  batchNumber: 'B-2026-0008',
  ownerId: 'owner-1',
  ownerName: 'Green Valley Farm',
  animalKind: 'Goat',
  headCount: 8,
  receivedDate: '2026-12-03T09:10:00',
  status: 'Queued',
  stages: [],
  updatedAt: '2026-12-03T09:42:00',
  completedAt: null,
}

export const completedBatch: PublicBatch = {
  id: 'b-0006',
  batchNumber: 'B-2026-0006',
  ownerId: 'owner-1',
  ownerName: 'Green Valley Farm',
  animalKind: 'Hog',
  headCount: 10,
  receivedDate: '2026-12-02T07:00:00',
  status: 'Completed',
  stages: [
    { stage: 0, startedAt: '2026-12-02T07:00:00', completedAt: '2026-12-02T07:30:00' },
    { stage: 1, startedAt: '2026-12-02T07:30:00', completedAt: '2026-12-02T08:00:00' },
    { stage: 2, startedAt: '2026-12-02T08:00:00', completedAt: '2026-12-02T08:20:00' },
    { stage: 3, startedAt: '2026-12-02T08:20:00', completedAt: '2026-12-02T09:30:00' },
    { stage: 4, startedAt: '2026-12-02T09:30:00', completedAt: '2026-12-02T09:50:00' },
    { stage: 5, startedAt: '2026-12-02T09:50:00', completedAt: '2026-12-02T10:40:00' },
    { stage: 6, startedAt: '2026-12-02T10:40:00', completedAt: '2026-12-02T14:30:00' },
    { stage: 7, startedAt: '2026-12-02T14:30:00', completedAt: '2026-12-02T15:45:00' },
    { stage: 8, startedAt: '2026-12-02T15:45:00', completedAt: '2026-12-02T16:30:00' },
  ],
  updatedAt: '2026-12-02T16:30:00',
  completedAt: '2026-12-02T16:30:00',
  summary: {
    liveWeightKg: 1200,
    carcassWeightKg: 780,
    cutWeightKg: 640,
    packages: 96,
  },
}
