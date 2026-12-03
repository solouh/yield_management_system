export type AnimalCondition = 'healthy' | 'limping' | 'dead'

export interface CurrentAnimal {
  sequence: number
  tagNumber: string
  liveWeightKg: number
}

export interface CurrentArrival {
  batchId: number
  batchNumber: string
  ownerName: string
  kindName: string
  expectedHeadCount: number
  receivedDate: string
  stageStartedAt: string
  animals: CurrentAnimal[]
}

export interface FloorStage {
  batchId: number
  batchNumber: string
  ownerName: string
  kindName: string
  headCount: number
  currentStage: number
  completedStages: number[]
  stageStartedAt: string
  blockers: string[]
}

export interface StageAdvanceResult {
  message: string
  current: FloorStage | null
}

export interface SubmissionAnimal {
  tagNumber: string
  liveWeightKg: number
  condition: AnimalCondition
}

export interface EmployeeState {
  paired: boolean
  deviceId: string
  serverUrl: string | null
  fingerprint: string | null
  current: CurrentArrival | null
  offline: boolean
  pendingCount: number
  pendingSubmissionId: string | null
  lastError: string | null
  accounts: TabletAccount[]
  user: TabletUser | null
  accountsSyncedAt: string | null
  accountsStale: boolean
}

export interface TabletAccount {
  id: number
  username: string
  displayName: string
  credentialVersion: number
}

export interface TabletUser {
  id: number
  username: string
  displayName: string
}

export interface SaveArrivalInput {
  batchId: number
  headCount: number
  deadCount: number
  animals: SubmissionAnimal[]
  notes: string | null
}

export interface SaveArrivalResult {
  state: EmployeeState
  submissionId: string
}

export interface SubmissionReceipt {
  id: string
  status: number
  reviewNote: string | null
}

export interface PairingPayload {
  v: number
  url: string
  code: string
  fingerprint: string
}
