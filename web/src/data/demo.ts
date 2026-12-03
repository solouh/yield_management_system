import type { Operation, Owner, PublicBatch, StageRecord } from '../domain/types'

export const demoOwner: Owner = {
  id: 'owner-green-valley',
  name: 'Green Valley Farm',
  phone: '+63 917 555 0100',
  address: 'Barangay San Isidro, Pampanga',
}

export const demoOperation: Operation = {
  name: 'Hillcrest Meats',
  phone: '+63 917 555 0199',
  address: 'San Fernando, Pampanga',
}

function minutesAgo(now: Date, minutes: number): string {
  return new Date(now.getTime() - minutes * 60_000).toISOString()
}

function hoursAgo(now: Date, hours: number): string {
  return minutesAgo(now, hours * 60)
}

function stage(
  now: Date,
  stageId: number,
  startHoursAgo: number,
  endHoursAgo: number | null,
): StageRecord {
  return {
    stage: stageId,
    startedAt: hoursAgo(now, startHoursAgo),
    completedAt: endHoursAgo === null ? null : hoursAgo(now, endHoursAgo),
  }
}

export function createDemoBatches(now: Date): PublicBatch[] {
  return [
    {
      id: 'b-2026-0007',
      batchNumber: 'B-2026-0007',
      ownerId: demoOwner.id,
      ownerName: demoOwner.name,
      animalKind: 'Hog',
      headCount: 12,
      receivedDate: hoursAgo(now, 3.3),
      status: 'InProgress',
      stages: [
        stage(now, 0, 3.3, 3),
        stage(now, 1, 3, 2.7),
        stage(now, 2, 2.7, 2.4),
        stage(now, 3, 2.4, 1.6),
        stage(now, 4, 1.6, 1.4),
        stage(now, 5, 1.4, 1.05),
        stage(now, 6, 1.05, null),
      ],
      updatedAt: minutesAgo(now, 4),
      completedAt: null,
    },
    {
      id: 'b-2026-0008',
      batchNumber: 'B-2026-0008',
      ownerId: demoOwner.id,
      ownerName: demoOwner.name,
      animalKind: 'Goat',
      headCount: 8,
      receivedDate: minutesAgo(now, 55),
      status: 'Queued',
      stages: [],
      updatedAt: minutesAgo(now, 18),
      completedAt: null,
    },
    {
      id: 'b-2026-0009',
      batchNumber: 'B-2026-0009',
      ownerId: demoOwner.id,
      ownerName: demoOwner.name,
      animalKind: 'Hog',
      headCount: 6,
      receivedDate: minutesAgo(now, 12),
      status: 'Queued',
      stages: [],
      updatedAt: minutesAgo(now, 12),
      completedAt: null,
    },
    {
      id: 'b-2026-0006',
      batchNumber: 'B-2026-0006',
      ownerId: demoOwner.id,
      ownerName: demoOwner.name,
      animalKind: 'Hog',
      headCount: 10,
      receivedDate: hoursAgo(now, 26),
      status: 'Completed',
      stages: [
        stage(now, 0, 26, 25.6),
        stage(now, 1, 25.6, 25.2),
        stage(now, 2, 25.2, 24.9),
        stage(now, 3, 24.9, 23.2),
        stage(now, 4, 23.2, 22.9),
        stage(now, 5, 22.9, 21.2),
        stage(now, 6, 21.2, 19.2),
        stage(now, 7, 19.2, 18.6),
        stage(now, 8, 18.6, 18),
      ],
      updatedAt: hoursAgo(now, 18),
      completedAt: hoursAgo(now, 18),
      summary: {
        liveWeightKg: 1200,
        carcassWeightKg: 780,
        cutWeightKg: 640,
        packages: 96,
      },
    },
    {
      id: 'b-2026-0005',
      batchNumber: 'B-2026-0005',
      ownerId: demoOwner.id,
      ownerName: demoOwner.name,
      animalKind: 'Goat',
      headCount: 7,
      receivedDate: hoursAgo(now, 74),
      status: 'Completed',
      stages: [
        stage(now, 0, 74, 73.6),
        stage(now, 1, 73.6, 73.2),
        stage(now, 2, 73.2, 72.9),
        stage(now, 3, 72.9, 71.4),
        stage(now, 4, 71.4, 71.1),
        stage(now, 5, 71.1, 69.6),
        stage(now, 6, 69.6, 67.8),
        stage(now, 7, 67.8, 67.2),
        stage(now, 8, 67.2, 66.8),
      ],
      updatedAt: hoursAgo(now, 66.8),
      completedAt: hoursAgo(now, 66.8),
      summary: {
        liveWeightKg: 420,
        carcassWeightKg: 268,
        cutWeightKg: 219,
        packages: 38,
      },
    },
  ]
}
