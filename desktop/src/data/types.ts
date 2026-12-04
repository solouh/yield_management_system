import type {
  BatchStatus,
  InspectionStatus,
  StageRecord,
  StorageType,
  WeightUnit,
  YieldLine,
} from '../domain/types'

export interface BatchOverview {
  id: number
  batchNumber: string
  ownerName: string
  kindName: string
  headCount: number
  status: BatchStatus
  receivedDate: string
  createdAt: string
  completedAt: string | null
  currentStage: number | null
  currentStageStartedAt: string | null
  ownerDetailsLocked: boolean
  animalCount: number
  liveWeightKg: number
  carcassWeightKg: number
  cutWeightKg: number
  packages: number
  updatedAt: string
}

export interface ExpiryAlert {
  lineId: number
  batchId: number
  batchNumber: string
  ownerName: string
  cutName: string
  expiryDate: string
  daysLeft: number
  weightKg: number
  packages: number
}

export interface DashboardData {
  operationName: string
  weightUnit: WeightUnit
  active: BatchOverview | null
  queue: BatchOverview[]
  recentCompleted: BatchOverview[]
  expiringSoon: ExpiryAlert[]
  pendingSubmissions: number
}

export interface AnimalRow {
  id: number
  sequence: number
  tagNumber: string | null
  liveWeightKg: number
  hotCarcassKg: number | null
  slaughterDate: string | null
  inspectionStatus: InspectionStatus
  inspectionNotes: string | null
  notes: string | null
}

export interface YieldLineRow extends YieldLine {
  id: number
  animalId: number
  sequence: number
}

export interface BatchOwnerInfo {
  name: string
  contactName: string
  phone: string
  email: string
  address: string
  latitude: number | null
  longitude: number | null
  bookingRef: string | null
  scheduledAt: string | null
}

export interface BatchDetailData {
  overview: BatchOverview
  owner: BatchOwnerInfo
  stages: StageRecord[]
  animals: AnimalRow[]
  yieldLines: YieldLineRow[]
}

export type AnimalCondition = 'healthy' | 'limping' | 'dead'

export interface SubmissionAnimal {
  tagNumber: string | null
  liveWeightKg: number
  condition: AnimalCondition
}

export interface OwnerAnimalInput {
  tagNumber: string
  liveWeightKg: number
}

export interface EmployeeSubmission {
  id: string
  deviceId: string
  batchId: number
  batchNumber: string
  ownerName: string
  kindName: string
  headCount: number
  deadCount: number
  animals: SubmissionAnimal[]
  notes: string | null
  recordedAt: string
  receivedAt: string
  status: 0 | 1 | 2
  reviewNote: string | null
  appliedAt: string | null
  recordedById?: number | null
  recordedByName?: string | null
}

export interface SyncDevice {
  id: string
  name: string
  role: string
  pairedAt: string
  lastSeenAt: string | null
  revokedAt: string | null
}

export interface SyncStatus {
  running: boolean
  url: string
  pairingCode: string
  expiresAt: number
  fingerprint: string
  error: string | null
  devices: SyncDevice[]
}

export interface SupabaseStatus {
  configured: boolean
  url: string
  ownerAppUrl: string
}

export interface SaveSupabaseInput {
  url: string
  secretKey: string
  ownerAppUrl: string
}

export interface OwnerLinkInfo {
  url: string
  batchNumber: string
  expiresAt: string
}

export interface CloudAnimal {
  tagNumber: string
  liveWeightKg: number
}

export interface CloudSubmission {
  id: string
  batchNumber: string
  ownerName: string
  animalKind: string
  headCount: number
  totalWeightKg: number
  weightMode: 'per_tag' | 'total'
  submittedAt: string
  animals: CloudAnimal[]
}

export interface CloudApplyResult {
  batchId: number
  batchNumber: string
  headCount: number
  totalWeightKg: number
}

export interface BookingOwner {
  farmName: string
  contactName: string
  phone: string
  email: string
  address: string
  latitude: number | null
  longitude: number | null
}

export interface RemoteBooking {
  id: string
  reference: string
  ownerId: string
  bookingDate: string
  slot: number
  startTime: string
  animalKind: string
  headCount: number
  notes: string | null
  status: 'requested' | 'confirmed' | 'declined' | 'cancelled' | 'completed'
  callNote: string | null
  confirmedBy: string | null
  confirmedAt: string | null
  declineNote: string | null
  cancelNote: string | null
  cancelledBy: string | null
  cancelledAt: string | null
  changeRequest: 'cancel' | 'move' | null
  changeNote: string | null
  preferredDate: string | null
  preferredSlot: number | null
  batchNumber: string | null
  scheduledAt: string | null
  createdAt: string
  owner: BookingOwner
}

export interface BookingConfirmResult {
  bookingId: string
  batchId: number
  batchNumber: string
}

export interface AnalyticsTotals {
  batches: number
  headCount: number
  liveWeightKg: number
  carcassWeightKg: number
  cutWeightKg: number
  packages: number
  carcassYieldPct: number
  cutYieldPct: number
  wastePct: number
}

export interface AnalyticsBatch {
  batchId: number
  batchNumber: string
  ownerName: string
  kindName: string
  completedAt: string
  headCount: number
  liveWeightKg: number
  carcassWeightKg: number
  cutWeightKg: number
  packages: number
  carcassYieldPct: number
  cutYieldPct: number
  wastePct: number
}

export interface AnalyticsOwner {
  ownerName: string
  batches: number
  headCount: number
  liveWeightKg: number
  carcassWeightKg: number
  cutWeightKg: number
  packages: number
  carcassYieldPct: number
  cutYieldPct: number
}

export interface AnalyticsData {
  totals: AnalyticsTotals
  batches: AnalyticsBatch[]
  owners: AnalyticsOwner[]
}

export interface OptionRow {
  id: number
  name: string
}

export interface NewBatchInput {
  ownerId: number
  animalKindId: number
  receivedDate: string
  headCount: number
  notes: string | null
}

export type UserRole = 'admin' | 'supervisor' | 'booking' | 'floor'

export interface SessionUser {
  id: number
  username: string
  displayName: string
  role: UserRole
  mustChangeSecret: boolean
}

export interface AuthStatus {
  needsSetup: boolean
  user: SessionUser | null
}

export interface UserRow {
  id: number
  username: string
  displayName: string
  role: UserRole
  isActive: boolean
  mustChangeSecret: boolean
  hasPassword: boolean
  hasPin: boolean
  lastLoginAt: string | null
  createdAt: string
}

export interface NewUserInput {
  username: string
  displayName: string
  role: UserRole
  secret: string
}

export interface UpdateUserInput {
  id: number
  displayName: string
  role: UserRole
  isActive: boolean
  newSecret: string | null
}

export interface AuditRow {
  id: number
  username: string | null
  displayName: string | null
  action: string
  entityType: string | null
  entityId: string | null
  detailsJson: string | null
  createdAt: string
}

export interface AuditSearchInput {
  search: string | null
  entityType: string | null
  limit: number
  offset: number
}

export interface AuditPage {
  rows: AuditRow[]
  total: number
}

export type { BatchStatus, InspectionStatus, StageRecord, StorageType, WeightUnit }
