export type BatchStatus = 'Queued' | 'InProgress' | 'Completed' | 'Cancelled'

export type AnimalKind = 'Hog' | 'Goat'

export interface StageRecord {
  stage: number
  startedAt: string
  completedAt: string | null
}

export interface BatchSummary {
  liveWeightKg: number
  carcassWeightKg: number
  cutWeightKg: number
  packages: number
}

export interface PublicBatch {
  id: string
  batchNumber: string
  ownerId: string
  ownerName: string
  animalKind: AnimalKind
  headCount: number
  receivedDate: string
  status: BatchStatus
  stages: StageRecord[]
  updatedAt: string
  completedAt: string | null
  summary?: BatchSummary
}

export interface Owner {
  id: string
  name: string
  phone: string
  address: string
}

export interface Operation {
  name: string
  phone: string
  address: string
}
