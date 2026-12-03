export const BatchStatus = {
  Queued: 0,
  InProgress: 1,
  Completed: 2,
  Cancelled: 3,
} as const

export type BatchStatus = (typeof BatchStatus)[keyof typeof BatchStatus]

export const StorageType = {
  Fresh: 0,
  Frozen: 1,
  Cured: 2,
} as const

export type StorageType = (typeof StorageType)[keyof typeof StorageType]

export const InspectionStatus = {
  Pending: 0,
  Passed: 1,
  Segregated: 2,
  DeadOnArrival: 3,
} as const

export type InspectionStatus = (typeof InspectionStatus)[keyof typeof InspectionStatus]

export const WeightUnit = {
  Kilograms: 0,
  Pounds: 1,
} as const

export type WeightUnit = (typeof WeightUnit)[keyof typeof WeightUnit]

export interface StageRecord {
  stage: number
  startedAt: string
  completedAt: string | null
  notes?: string | null
}

export interface YieldLine {
  id?: number
  batchId?: number
  animalId?: number
  cutName: string
  weightKg: number
  packages: number
  packDate: string
  storageType: StorageType
  expiryDate: string
  isDisposed: boolean
  notes?: string | null
}

export interface Animal {
  id?: number
  sequence: number
  tagNumber?: string | null
  liveWeightKg: number
  hotCarcassKg: number | null
  slaughterDate?: string | null
  inspectionStatus: InspectionStatus
  inspectionNotes?: string | null
  notes?: string | null
  yieldLines: YieldLine[]
}

export interface ShelfLifeRule {
  animalKindId: number | null
  cutName: string | null
  storageType: StorageType
  days: number
  isActive: boolean
}
