import { invoke } from '@tauri-apps/api/core'
import { createDemoBatchDetail, createDemoBatches, createDemoDashboard, createDemoSubmissions } from './demo'
import type {
  AnalyticsData,
  AuditPage,
  AuditRow,
  AuditSearchInput,
  AuthStatus,
  BatchDetailData,
  BatchOverview,
  BookingConfirmResult,
  CloudApplyResult,
  CloudSubmission,
  DashboardData,
  EmployeeSubmission,
  NewBatchInput,
  NewUserInput,
  OptionRow,
  OwnerAnimalInput,
  OwnerLinkInfo,
  RemoteBooking,
  SaveSupabaseInput,
  SessionUser,
  SupabaseStatus,
  SyncStatus,
  UpdateUserInput,
  UserRow,
} from './types'

export interface DesktopRepository {
  authStatus(): Promise<AuthStatus>
  setupAdmin(input: {
    username: string
    displayName: string
    password: string
  }): Promise<AuthStatus>
  login(input: { username: string; password: string }): Promise<AuthStatus>
  logout(): Promise<AuthStatus>
  changeSecret(newSecret: string): Promise<AuthStatus>
  listUsers(): Promise<UserRow[]>
  createUser(input: NewUserInput): Promise<UserRow>
  updateUser(input: UpdateUserInput): Promise<UserRow>
  resetUserSecret(id: number, secret: string): Promise<UserRow>
  listAudit(limit: number): Promise<AuditRow[]>
  searchAudit(input: AuditSearchInput): Promise<AuditPage>
  getDashboard(): Promise<DashboardData>
  loadAnalytics(): Promise<AnalyticsData>
  listBatches(): Promise<BatchOverview[]>
  getBatch(id: number): Promise<BatchDetailData>
  saveReportPdf(fileName: string, bytes: number[]): Promise<string>
  openExternalUrl(url: string): Promise<void>
  listOwners(): Promise<OptionRow[]>
  listAnimalKinds(): Promise<OptionRow[]>
  registerBatch(input: NewBatchInput): Promise<BatchOverview>
  saveOwnerDetails(id: number, animals: OwnerAnimalInput[]): Promise<BatchDetailData>
  reopenOwnerDetails(id: number): Promise<BatchDetailData>
  startBatch(id: number): Promise<string>
  advanceBatch(id: number): Promise<string>
  listSubmissions(): Promise<EmployeeSubmission[]>
  approveSubmission(id: string): Promise<EmployeeSubmission>
  rejectSubmission(id: string, note: string | null): Promise<EmployeeSubmission>
  getSyncStatus(): Promise<SyncStatus>
  newPairingCode(): Promise<SyncStatus>
  revokeDevice(id: string): Promise<SyncStatus>
  getCloudStatus(): Promise<SupabaseStatus>
  saveCloudConfig(input: SaveSupabaseInput): Promise<SupabaseStatus>
  createOwnerLink(batchId: number): Promise<OwnerLinkInfo>
  listCloudSubmissions(): Promise<CloudSubmission[]>
  applyCloudSubmission(id: string): Promise<CloudApplyResult>
  listBookings(): Promise<RemoteBooking[]>
  confirmBooking(id: string, callNote: string): Promise<BookingConfirmResult>
  declineBooking(id: string, note: string): Promise<void>
  cancelBooking(id: string, note: string): Promise<void>
  restoreBooking(id: string): Promise<void>
  moveBooking(id: string, bookingDate: string, slot: number): Promise<void>
  dismissBookingRequest(id: string): Promise<void>
  isPreview: boolean
}

const demoSubmissions = createDemoSubmissions(new Date())
const demoRegistered: BatchOverview[] = []

const demoOwners = [
  { id: 1, name: 'Green Valley Farm' },
  { id: 2, name: 'Riverside Goats' },
  { id: 3, name: 'Hillcrest Ranch' },
]
const demoKinds = [
  { id: 1, name: 'Hog' },
  { id: 2, name: 'Goat' },
]

let demoSync: SyncStatus = {
  running: true,
  url: 'https://192.168.0.10:8787',
  pairingCode: '482913',
  expiresAt: Math.floor(Date.now() / 1000) + 600,
  fingerprint: '8f4c1e2d9a7b3c6e5d0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d',
  error: null,
  devices: [
    {
      id: 'floor-tablet-1',
      name: 'Floor tablet 1',
      role: 'employee',
      pairedAt: '2026-12-02T08:00:00',
      lastSeenAt: '2026-12-03T09:58:00',
      revokedAt: null,
    },
  ],
}

let demoCloud: SupabaseStatus = {
  configured: false,
  url: '',
  ownerAppUrl: 'http://localhost:5173',
}

const demoAdmin: SessionUser = {
  id: 1,
  username: 'admin',
  displayName: 'Demo Admin',
  role: 'admin',
  mustChangeSecret: false,
}

let demoAuthUser: SessionUser | null = demoAdmin

let demoUsers: UserRow[] = [
  {
    id: 1,
    username: 'admin',
    displayName: 'Demo Admin',
    role: 'admin',
    isActive: true,
    mustChangeSecret: false,
    hasPassword: true,
    hasPin: false,
    lastLoginAt: new Date().toISOString(),
    createdAt: '2026-11-01T08:00:00',
  },
  {
    id: 2,
    username: 'maria',
    displayName: 'Maria Santos',
    role: 'supervisor',
    isActive: true,
    mustChangeSecret: false,
    hasPassword: true,
    hasPin: false,
    lastLoginAt: null,
    createdAt: '2026-11-02T08:00:00',
  },
  {
    id: 3,
    username: 'jose',
    displayName: 'Jose Cruz',
    role: 'floor',
    isActive: true,
    mustChangeSecret: false,
    hasPassword: false,
    hasPin: true,
    lastLoginAt: null,
    createdAt: '2026-11-02T08:00:00',
  },
]

let demoAudit: AuditRow[] = [
  {
    id: 1,
    username: 'admin',
    displayName: 'Demo Admin',
    action: 'auth.login',
    entityType: 'user',
    entityId: '1',
    detailsJson: null,
    createdAt: new Date().toISOString(),
  },
  {
    id: 2,
    username: 'maria',
    displayName: 'Maria Santos',
    action: 'booking.confirmed',
    entityType: 'booking',
    entityId: 'demo-booking-1',
    detailsJson: '{"batchNumber":"B-2026-0011","callNote":"Confirmed 12 head."}',
    createdAt: new Date(Date.now() - 1000 * 60 * 24).toISOString(),
  },
  {
    id: 3,
    username: 'jose',
    displayName: 'Jose Cruz',
    action: 'batch.stage_completed',
    entityType: 'batch',
    entityId: '8',
    detailsJson: '{"stage":6,"stageLabel":"Hanging","role":"floor"}',
    createdAt: new Date(Date.now() - 1000 * 60 * 58).toISOString(),
  },
]

const demoRepository: DesktopRepository = {
  isPreview: true,
  async authStatus() {
    return { needsSetup: false, user: demoAuthUser }
  },
  async setupAdmin(input) {
    const user: SessionUser = {
      id: 1,
      username: input.username,
      displayName: input.displayName,
      role: 'admin',
      mustChangeSecret: false,
    }
    demoAuthUser = user
    return { needsSetup: false, user }
  },
  async login(input) {
    if (!input.username.trim() || !input.password) {
      throw new Error('Enter your username and password.')
    }
    demoAuthUser = demoAdmin
    return { needsSetup: false, user: demoAdmin }
  },
  async logout() {
    demoAuthUser = null
    return { needsSetup: false, user: null }
  },
  async changeSecret() {
    if (demoAuthUser) {
      demoAuthUser = { ...demoAuthUser, mustChangeSecret: false }
    }
    return { needsSetup: false, user: demoAuthUser }
  },
  async listUsers() {
    return [...demoUsers]
  },
  async createUser(input) {
    const user: UserRow = {
      id: demoUsers.length + 1,
      username: input.username,
      displayName: input.displayName,
      role: input.role,
      isActive: true,
      mustChangeSecret: false,
      hasPassword: input.role !== 'floor',
      hasPin: input.role === 'floor',
      lastLoginAt: null,
      createdAt: new Date().toISOString(),
    }
    demoUsers = [...demoUsers, user]
    return user
  },
  async updateUser(input) {
    demoUsers = demoUsers.map((user) =>
      user.id === input.id
        ? {
            ...user,
            displayName: input.displayName,
            role: input.role,
            isActive: input.isActive,
            hasPassword: input.role !== 'floor',
            hasPin: input.role === 'floor',
          }
        : user,
    )
    return demoUsers.find((user) => user.id === input.id) as UserRow
  },
  async resetUserSecret(id) {
    return demoUsers.find((user) => user.id === id) as UserRow
  },
  async listAudit() {
    return [...demoAudit]
  },  async searchAudit(input) {
    const search = (input.search ?? '').trim().toLowerCase()
    const entity = input.entityType ?? ''
    const filtered = demoAudit.filter((entry) => {
      const matchesSearch =
        !search ||
        [
          entry.username,
          entry.displayName,
          entry.action,
          entry.entityType,
          entry.entityId,
          entry.detailsJson,
        ]
          .join(' ')
          .toLowerCase()
          .includes(search)
      const matchesEntity = !entity || entry.entityType === entity
      return matchesSearch && matchesEntity
    })
    const offset = Math.max(0, input.offset)
    const limit = Math.max(1, input.limit)
    return { rows: filtered.slice(offset, offset + limit), total: filtered.length }
  },
  async getDashboard() {
    const dashboard = createDemoDashboard(new Date())
    return {
      ...dashboard,
      pendingSubmissions: demoSubmissions.filter((submission) => submission.status === 0).length,
    }
  },
  async loadAnalytics() {
    return {
      totals: {
        batches: 0,
        headCount: 0,
        liveWeightKg: 0,
        carcassWeightKg: 0,
        cutWeightKg: 0,
        packages: 0,
        carcassYieldPct: 0,
        cutYieldPct: 0,
        wastePct: 0,
      },
      batches: [],
      owners: [],
    }
  },
  async listBatches() {
    return [...demoRegistered, ...createDemoBatches(new Date())]
  },
  async getBatch() {
    return createDemoBatchDetail(new Date())
  },
  async saveReportPdf() {
    return 'Report ready'
  },
  async openExternalUrl(url: string) {
    window.open(url, '_blank', 'noopener')
  },
  async listOwners() {
    return demoOwners
  },
  async listAnimalKinds() {
    return demoKinds
  },
  async registerBatch(input) {
    const owner = demoOwners.find((item) => item.id === input.ownerId)
    const kind = demoKinds.find((item) => item.id === input.animalKindId)
    if (!owner || !kind) {
      throw new Error('Choose an owner and animal kind.')
    }
    const id = 100 + demoRegistered.length
    const year = input.receivedDate.slice(0, 4)
    const batch: BatchOverview = {
      id,
      batchNumber: `B-${year}-${String(900 + demoRegistered.length).padStart(4, '0')}`,
      ownerName: owner.name,
      kindName: kind.name,
      headCount: input.headCount,
      status: 0,
      receivedDate: `${input.receivedDate}T00:00:00`,
      createdAt: new Date().toISOString(),
      completedAt: null,
      currentStage: null,
      currentStageStartedAt: null,
      ownerDetailsLocked: false,
      animalCount: input.headCount,
      liveWeightKg: 0,
      carcassWeightKg: 0,
      cutWeightKg: 0,
      packages: 0,
      updatedAt: new Date().toISOString(),
    }
    demoRegistered.unshift(batch)
    return batch
  },
  async saveOwnerDetails(id, animals) {
    const detail = createDemoBatchDetail(new Date())
    detail.overview = {
      ...detail.overview,
      id,
      headCount: animals.length,
      ownerDetailsLocked: true,
      animalCount: animals.length,
      liveWeightKg: animals.reduce((total, animal) => total + animal.liveWeightKg, 0),
    }
    detail.animals = animals.map((animal, index) => ({
      id: index + 1,
      sequence: index + 1,
      tagNumber: animal.tagNumber,
      liveWeightKg: animal.liveWeightKg,
      hotCarcassKg: null,
      slaughterDate: null,
      inspectionStatus: 0,
      inspectionNotes: null,
      notes: null,
    }))
    const registered = demoRegistered.find((batch) => batch.id === id)
    if (registered) {
      registered.headCount = animals.length
      registered.ownerDetailsLocked = true
      registered.animalCount = animals.length
      registered.liveWeightKg = detail.overview.liveWeightKg
    }
    return detail
  },
  async reopenOwnerDetails(id) {
    const detail = createDemoBatchDetail(new Date())
    detail.overview = { ...detail.overview, id, ownerDetailsLocked: false }
    const registered = demoRegistered.find((batch) => batch.id === id)
    if (registered) {
      registered.ownerDetailsLocked = false
    }
    return detail
  },
  async startBatch(id) {
    const batch = demoRegistered.find((item) => item.id === id)
    if (batch) {
      batch.status = 1
      batch.currentStage = 0
      batch.currentStageStartedAt = new Date().toISOString()
    }
    return 'Batch started at Pickup.'
  },
  async advanceBatch() {
    return 'Stage complete. Batch moved to the next stage.'
  },
  async listSubmissions() {
    return [...demoSubmissions]
  },
  async approveSubmission(id) {
    const submission = demoSubmissions.find((item) => item.id === id)
    if (!submission) {
      throw new Error('Arrival not found.')
    }
    if (submission.status !== 0) {
      throw new Error('This arrival has already been reviewed.')
    }
    submission.status = 1
    submission.appliedAt = new Date().toISOString()
    return { ...submission }
  },
  async rejectSubmission(id, note) {
    const submission = demoSubmissions.find((item) => item.id === id)
    if (!submission) {
      throw new Error('Arrival not found.')
    }
    if (submission.status !== 0) {
      throw new Error('This arrival has already been reviewed.')
    }
    submission.status = 2
    submission.reviewNote = note
    return { ...submission }
  },
  async getSyncStatus() {
    return { ...demoSync, devices: [...demoSync.devices] }
  },
  async newPairingCode() {
    demoSync = {
      ...demoSync,
      pairingCode: String(Math.floor(100000 + Math.random() * 900000)),
      expiresAt: Math.floor(Date.now() / 1000) + 600,
    }
    return { ...demoSync, devices: [...demoSync.devices] }
  },
  async revokeDevice(id) {
    demoSync = {
      ...demoSync,
      devices: demoSync.devices.map((device) =>
        device.id === id ? { ...device, revokedAt: new Date().toISOString() } : device,
      ),
    }
    return { ...demoSync, devices: [...demoSync.devices] }
  },
  async getCloudStatus() {
    return { ...demoCloud }
  },
  async saveCloudConfig(input) {
    demoCloud = {
      configured: true,
      url: input.url,
      ownerAppUrl: input.ownerAppUrl,
    }
    return { ...demoCloud }
  },
  async createOwnerLink(batchId) {
    return {
      url: `http://localhost:5173/entry#t=demo-${batchId}`,
      batchNumber: 'B-DEMO-0001',
      expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    }
  },
  async listCloudSubmissions() {
    return []
  },
  async applyCloudSubmission(id) {
    return { batchId: 0, batchNumber: `cloud-${id}`, headCount: 0, totalWeightKg: 0 }
  },
  async listBookings() {
    return []
  },
  async confirmBooking(id) {
    return { bookingId: id, batchId: 0, batchNumber: 'B-DEMO-0001' }
  },
  async declineBooking() {},
  async cancelBooking() {},
  async restoreBooking() {},
  async moveBooking() {},
  async dismissBookingRequest() {},
}

const tauriRepository: DesktopRepository = {
  isPreview: false,
  async authStatus() {
    return invoke<AuthStatus>('auth_status')
  },
  async setupAdmin(input) {
    return invoke<AuthStatus>('auth_setup_admin', { input })
  },
  async login(input) {
    return invoke<AuthStatus>('auth_login', { input })
  },
  async logout() {
    return invoke<AuthStatus>('auth_logout')
  },
  async changeSecret(newSecret: string) {
    return invoke<AuthStatus>('auth_change_secret', { newSecret })
  },
  async listUsers() {
    return invoke<UserRow[]>('list_users')
  },
  async createUser(input) {
    return invoke<UserRow>('create_user', { input })
  },
  async updateUser(input) {
    return invoke<UserRow>('update_user', { input })
  },
  async resetUserSecret(id: number, secret: string) {
    return invoke<UserRow>('reset_user_secret', { id, secret })
  },
  async listAudit(limit: number) {
    return invoke<AuditRow[]>('list_audit', { limit })
  },
  async searchAudit(input: AuditSearchInput) {
    return invoke<AuditPage>('search_audit', { input })
  },
  async getDashboard() {
    return invoke<DashboardData>('load_dashboard')
  },
  async loadAnalytics() {
    return invoke<AnalyticsData>('load_analytics')
  },
  async listBatches() {
    return invoke<BatchOverview[]>('list_batches')
  },
  async getBatch(id: number) {
    return invoke<BatchDetailData>('get_batch', { id })
  },
  async saveReportPdf(fileName: string, bytes: number[]) {
    return invoke<string>('save_report_pdf', { fileName, bytes })
  },
  async openExternalUrl(url: string) {
    return invoke<void>('open_external_url', { url })
  },
  async listOwners() {
    return invoke<OptionRow[]>('list_owners')
  },
  async listAnimalKinds() {
    return invoke<OptionRow[]>('list_animal_kinds')
  },
  async registerBatch(input: NewBatchInput) {
    return invoke<BatchOverview>('register_batch', { input })
  },
  async saveOwnerDetails(id: number, animals: OwnerAnimalInput[]) {
    return invoke<BatchDetailData>('save_owner_details', { batchId: id, animals })
  },
  async reopenOwnerDetails(id: number) {
    return invoke<BatchDetailData>('reopen_owner_details', { batchId: id })
  },
  async startBatch(id: number) {
    return invoke<string>('start_batch', { id })
  },
  async advanceBatch(id: number) {
    return invoke<string>('advance_batch', { id })
  },
  async listSubmissions() {
    return invoke<EmployeeSubmission[]>('list_submissions')
  },
  async approveSubmission(id: string) {
    return invoke<EmployeeSubmission>('approve_submission', { id })
  },
  async rejectSubmission(id: string, note: string | null) {
    return invoke<EmployeeSubmission>('reject_submission', { id, note })
  },
  async getSyncStatus() {
    return invoke<SyncStatus>('sync_status')
  },
  async newPairingCode() {
    return invoke<SyncStatus>('sync_new_code')
  },
  async revokeDevice(id: string) {
    return invoke<SyncStatus>('sync_revoke_device', { id })
  },
  async getCloudStatus() {
    return invoke<SupabaseStatus>('supabase_status')
  },
  async saveCloudConfig(input: SaveSupabaseInput) {
    return invoke<SupabaseStatus>('save_supabase_config', {
      url: input.url,
      secretKey: input.secretKey,
      ownerAppUrl: input.ownerAppUrl,
    })
  },
  async createOwnerLink(batchId: number) {
    return invoke<OwnerLinkInfo>('create_owner_link', { batchId })
  },
  async listCloudSubmissions() {
    return invoke<CloudSubmission[]>('list_cloud_submissions')
  },
  async applyCloudSubmission(id: string) {
    return invoke<CloudApplyResult>('apply_cloud_submission', { id })
  },
  async listBookings() {
    return invoke<RemoteBooking[]>('list_bookings')
  },
  async confirmBooking(id: string, callNote: string) {
    return invoke<BookingConfirmResult>('confirm_booking', { id, callNote })
  },
  async declineBooking(id: string, note: string) {
    return invoke<void>('decline_booking', { id, note })
  },
  async cancelBooking(id: string, note: string) {
    return invoke<void>('cancel_booking', { id, note })
  },
  async restoreBooking(id: string) {
    return invoke<void>('restore_booking', { id })
  },
  async moveBooking(id: string, bookingDate: string, slot: number) {
    return invoke<void>('move_booking', { id, bookingDate, slot })
  },
  async dismissBookingRequest(id: string) {
    return invoke<void>('dismiss_booking_request', { id })
  },
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

export const repository: DesktopRepository = isTauriRuntime()
  ? tauriRepository
  : demoRepository
