import { BatchStatus, InspectionStatus, StorageType, WeightUnit } from '../domain/types'
import type {
  AnimalRow,
  BatchDetailData,
  BatchOverview,
  DashboardData,
  EmployeeSubmission,
  ExpiryAlert,
  SubmissionAnimal,
  YieldLineRow,
} from './types'

function isoMinutesAgo(now: Date, minutes: number): string {
  return new Date(now.getTime() - minutes * 60_000).toISOString()
}

function stage(now: Date, id: number, startMinutesAgo: number, endMinutesAgo: number | null) {
  return {
    stage: id,
    startedAt: isoMinutesAgo(now, startMinutesAgo),
    completedAt: endMinutesAgo === null ? null : isoMinutesAgo(now, endMinutesAgo),
  }
}

function makeAnimals(): AnimalRow[] {
  const weights = [
    [118.4, 76.2],
    [121.1, 78.4],
    [116.8, 74.9],
    [124.3, 80.1],
    [119.6, 77.2],
    [122.7, 79.4],
    [117.5, 75.5],
    [125.2, 81.0],
    [120.3, 77.8],
    [123.4, 79.9],
    [119.0, 76.7],
    [121.9, 78.8],
  ]

  return weights.map(([live, carcass], index) => ({
    id: 100 + index,
    sequence: index + 1,
    tagNumber: `H-${String(index + 1).padStart(3, '0')}`,
    liveWeightKg: live,
    hotCarcassKg: carcass,
    slaughterDate: index < 8 ? isoMinutesAgo(new Date(), 180) : null,
    inspectionStatus: index === 8 ? InspectionStatus.Segregated : InspectionStatus.Passed,
    inspectionNotes: index === 8 ? 'Minor bruising, kept separate.' : null,
    notes: null,
  }))
}

function makeYieldLines(): YieldLineRow[] {
  const cuts = ['Ham', 'Loin', 'Belly', 'Shoulder', 'Ribs', 'Offal']
  const lines: YieldLineRow[] = []

  for (let animal = 1; animal <= 6; animal += 1) {
    cuts.forEach((cut, index) => {
      lines.push({
        id: animal * 10 + index,
        animalId: 100 + animal - 1,
        sequence: animal,
        cutName: cut,
        weightKg: 12 + animal * 1.4 + index * 2.2,
        packages: 2 + (index % 3),
        packDate: '2026-12-03',
        storageType: index === 5 ? StorageType.Frozen : StorageType.Fresh,
        expiryDate: index === 5 ? '2027-06-01' : '2026-12-10',
        isDisposed: false,
        notes: null,
      })
    })
  }

  return lines
}

const demoAnimals = makeAnimals()
const demoYieldLines = makeYieldLines()

export function createDemoDashboard(now: Date): DashboardData {
  const active: BatchOverview = {
    id: 8,
    batchNumber: 'B-2026-0008',
    ownerName: 'Green Valley Farm',
    kindName: 'Hog',
    headCount: 12,
    status: BatchStatus.InProgress,
    receivedDate: isoMinutesAgo(now, 200),
    createdAt: isoMinutesAgo(now, 200),
    completedAt: null,
    currentStage: 6,
    currentStageStartedAt: isoMinutesAgo(now, 85),
    ownerDetailsLocked: true,
    animalCount: 12,
    liveWeightKg: 1450.2,
    carcassWeightKg: 937.9,
    cutWeightKg: 742.8,
    packages: 112,
    updatedAt: isoMinutesAgo(now, 4),
  }

  const queue: BatchOverview[] = [
    {
      id: 9,
      batchNumber: 'B-2026-0009',
      ownerName: 'Riverside Goats',
      kindName: 'Goat',
      headCount: 8,
      status: BatchStatus.Queued,
      receivedDate: isoMinutesAgo(now, 55),
      createdAt: isoMinutesAgo(now, 55),
      completedAt: null,
      currentStage: null,
      currentStageStartedAt: null,
      ownerDetailsLocked: false,
      animalCount: 8,
      liveWeightKg: 0,
      carcassWeightKg: 0,
      cutWeightKg: 0,
      packages: 0,
      updatedAt: isoMinutesAgo(now, 18),
    },
    {
      id: 10,
      batchNumber: 'B-2026-0010',
      ownerName: 'Hillcrest Ranch',
      kindName: 'Hog',
      headCount: 15,
      status: BatchStatus.Queued,
      receivedDate: isoMinutesAgo(now, 12),
      createdAt: isoMinutesAgo(now, 12),
      completedAt: null,
      currentStage: null,
      currentStageStartedAt: null,
      ownerDetailsLocked: false,
      animalCount: 15,
      liveWeightKg: 0,
      carcassWeightKg: 0,
      cutWeightKg: 0,
      packages: 0,
      updatedAt: isoMinutesAgo(now, 12),
    },
  ]

  const recentCompleted: BatchOverview[] = [
    {
      id: 7,
      batchNumber: 'B-2026-0007',
      ownerName: 'Green Valley Farm',
      kindName: 'Hog',
      headCount: 10,
      status: BatchStatus.Completed,
      receivedDate: isoMinutesAgo(now, 1560),
      createdAt: isoMinutesAgo(now, 1560),
      completedAt: isoMinutesAgo(now, 1080),
      currentStage: null,
      currentStageStartedAt: null,
      ownerDetailsLocked: false,
      animalCount: 10,
      liveWeightKg: 1200,
      carcassWeightKg: 780,
      cutWeightKg: 640,
      packages: 96,
      updatedAt: isoMinutesAgo(now, 1080),
    },
    {
      id: 6,
      batchNumber: 'B-2026-0006',
      ownerName: 'Hillcrest Ranch',
      kindName: 'Goat',
      headCount: 16,
      status: BatchStatus.Completed,
      receivedDate: isoMinutesAgo(now, 4320),
      createdAt: isoMinutesAgo(now, 4320),
      completedAt: isoMinutesAgo(now, 4000),
      currentStage: null,
      currentStageStartedAt: null,
      ownerDetailsLocked: false,
      animalCount: 16,
      liveWeightKg: 880,
      carcassWeightKg: 558,
      cutWeightKg: 462,
      packages: 88,
      updatedAt: isoMinutesAgo(now, 4000),
    },
  ]

  const expiringSoon: ExpiryAlert[] = [
    {
      lineId: 101,
      batchId: 7,
      batchNumber: 'B-2026-0007',
      ownerName: 'Green Valley Farm',
      cutName: 'Offal',
      expiryDate: new Date(now.getTime() + 2 * 86_400_000).toISOString().slice(0, 10),
      daysLeft: 2,
      weightKg: 18.4,
      packages: 4,
    },
    {
      lineId: 102,
      batchId: 7,
      batchNumber: 'B-2026-0007',
      ownerName: 'Green Valley Farm',
      cutName: 'Trim',
      expiryDate: new Date(now.getTime() + 4 * 86_400_000).toISOString().slice(0, 10),
      daysLeft: 4,
      weightKg: 12.2,
      packages: 3,
    },
    {
      lineId: 103,
      batchId: 6,
      batchNumber: 'B-2026-0006',
      ownerName: 'Hillcrest Ranch',
      cutName: 'Loin',
      expiryDate: new Date(now.getTime() + 6 * 86_400_000).toISOString().slice(0, 10),
      daysLeft: 6,
      weightKg: 24.7,
      packages: 6,
    },
  ]

  return {
    operationName: 'Hillcrest Custom Meats',
    weightUnit: WeightUnit.Kilograms,
    active,
    queue,
    recentCompleted,
    expiringSoon,
    pendingSubmissions: 2,
  }
}

export function createDemoBatchDetail(now: Date): BatchDetailData {
  const overview: BatchOverview = {
    id: 8,
    batchNumber: 'B-2026-0008',
    ownerName: 'Green Valley Farm',
    kindName: 'Hog',
    headCount: 12,
    status: BatchStatus.InProgress,
    receivedDate: isoMinutesAgo(now, 200),
    createdAt: isoMinutesAgo(now, 200),
    completedAt: null,
    currentStage: 6,
    currentStageStartedAt: isoMinutesAgo(now, 85),
    ownerDetailsLocked: true,
    animalCount: 12,
    liveWeightKg: 1450.2,
    carcassWeightKg: 937.9,
    cutWeightKg: 742.8,
    packages: 112,
    updatedAt: isoMinutesAgo(now, 4),
  }

  return {
    overview,
    owner: {
      name: overview.ownerName,
      contactName: 'Maria Santos',
      phone: '+63 917 555 0134',
      email: 'maria@greenvalley.test',
      address: 'Green Valley Farm, Purok 3',
      latitude: 8.9475,
      longitude: 125.5406,
      bookingRef: 'YT-3F91C2A7',
      scheduledAt: isoMinutesAgo(now, 200),
    },
    stages: [
      stage(now, 0, 200, 185),
      stage(now, 1, 185, 170),
      stage(now, 2, 170, 150),
      stage(now, 3, 150, 120),
      stage(now, 4, 120, 110),
      stage(now, 5, 110, 85),
      stage(now, 6, 85, null),
    ],
    animals: demoAnimals,
    yieldLines: demoYieldLines,
  }
}

export function createDemoBatches(now: Date): BatchOverview[] {
  const dashboard = createDemoDashboard(now)
  return [
    ...(dashboard.active ? [dashboard.active] : []),
    ...dashboard.queue,
    ...dashboard.recentCompleted,
  ]
}

function weights(count: number, deadIndex = -1): SubmissionAnimal[] {
  return Array.from({ length: count }, (_, index) => ({
    tagNumber: `H-${String(index + 1).padStart(3, '0')}`,
    liveWeightKg: Math.round((112 + index * 1.7 + (index % 3) * 2.1) * 10) / 10,
    condition: index === deadIndex ? 'dead' : 'healthy',
  }))
}

export function createDemoSubmissions(now: Date): EmployeeSubmission[] {
  return [
    {
      id: 'submission-demo-0001',
      deviceId: 'floor-tablet-1',
      batchId: 8,
      batchNumber: 'B-2026-0008',
      ownerName: 'Green Valley Farm',
      kindName: 'Hog',
      headCount: 12,
      deadCount: 1,
      animals: weights(12, 8),
      notes: 'One hog was dead on arrival; the rest walked off the truck.',
      recordedAt: isoMinutesAgo(now, 9),
      receivedAt: isoMinutesAgo(now, 8),
      status: 0,
      reviewNote: null,
      appliedAt: null,
      recordedById: 3,
      recordedByName: 'Jose Cruz',
    },
    {
      id: 'submission-demo-0002',
      deviceId: 'floor-tablet-2',
      batchId: 9,
      batchNumber: 'B-2026-0009',
      ownerName: 'Riverside Goats',
      kindName: 'Goat',
      headCount: 8,
      deadCount: 0,
      animals: weights(8),
      notes: null,
      recordedAt: isoMinutesAgo(now, 41),
      receivedAt: isoMinutesAgo(now, 40),
      status: 0,
      reviewNote: null,
      appliedAt: null,
      recordedById: 4,
      recordedByName: 'Ana Reyes',
    },
    {
      id: 'submission-demo-0003',
      deviceId: 'floor-tablet-1',
      batchId: 7,
      batchNumber: 'B-2026-0007',
      ownerName: 'Green Valley Farm',
      kindName: 'Hog',
      headCount: 10,
      deadCount: 0,
      animals: weights(10),
      notes: 'Arrival weights imported from the tablet.',
      recordedAt: isoMinutesAgo(now, 1565),
      receivedAt: isoMinutesAgo(now, 1564),
      status: 1,
      reviewNote: null,
      appliedAt: isoMinutesAgo(now, 1560),
      recordedById: 3,
      recordedByName: 'Jose Cruz',
    },
    {
      id: 'submission-demo-0004',
      deviceId: 'floor-tablet-2',
      batchId: 6,
      batchNumber: 'B-2026-0006',
      ownerName: 'Hillcrest Ranch',
      kindName: 'Goat',
      headCount: 16,
      deadCount: 2,
      animals: weights(16, 3),
      notes: null,
      recordedAt: isoMinutesAgo(now, 4330),
      receivedAt: isoMinutesAgo(now, 4329),
      status: 2,
      reviewNote: 'Weights did not match the receiving sheet. Re-entered by admin.',
      appliedAt: null,
      recordedById: 4,
      recordedByName: 'Ana Reyes',
    },
  ]
}
