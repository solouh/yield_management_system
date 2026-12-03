import { invoke } from '@tauri-apps/api/core'
import type {
  EmployeeState,
  FloorStage,
  PairingPayload,
  SaveArrivalInput,
  SaveArrivalResult,
  StageAdvanceResult,
  SubmissionReceipt,
} from './types'

export function messageFromError(reason: unknown, fallback = 'Something went wrong.'): string {
  if (reason instanceof Error && reason.message) return reason.message
  if (typeof reason === 'string' && reason.trim()) return reason
  if (reason && typeof reason === 'object') {
    const record = reason as { message?: unknown; error?: unknown }
    if (typeof record.message === 'string' && record.message.trim()) return record.message
    if (typeof record.error === 'string' && record.error.trim()) return record.error
  }
  return fallback
}

export function loadEmployeeState() {
  return invoke<EmployeeState>('employee_state')
}

export function refreshAccounts() {
  return invoke<EmployeeState>('refresh_accounts')
}

export function pairTablet(serverUrl: string, code: string, fingerprint: string) {
  return invoke<EmployeeState>('pair_tablet', { serverUrl, code, fingerprint })
}

export function loginTablet(userId: number, pin: string) {
  return invoke<EmployeeState>('login_tablet', { userId, pin })
}

export function logoutTablet() {
  return invoke<EmployeeState>('logout_tablet')
}

export function saveArrival(input: SaveArrivalInput) {
  return invoke<SaveArrivalResult>('save_arrival', { input })
}

export function loadFloorStage() {
  return invoke<FloorStage | null>('floor_stage')
}

export function advanceFloorStage(batchId: number) {
  return invoke<StageAdvanceResult>('advance_floor_stage', { batchId })
}

export function retryPending() {
  return invoke<EmployeeState>('retry_pending')
}

export function submissionStatus(id: string) {
  return invoke<SubmissionReceipt>('submission_status', { id })
}

export function unpairTablet() {
  return invoke<EmployeeState>('unpair')
}

export function canScanQr(): boolean {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)
}

export async function scanPairingCode(): Promise<PairingPayload> {
  const { Format, checkPermissions, requestPermissions, scan } = await import(
    '@tauri-apps/plugin-barcode-scanner'
  )

  let permission = await checkPermissions()
  if (permission !== 'granted') {
    permission = await requestPermissions()
  }
  if (permission !== 'granted') {
    throw new Error(
      'Camera access is blocked. Open Android Settings > Apps > YieldTrack Floor > Permissions > Camera and allow it.',
    )
  }

  let result
  try {
    result = await scan({ windowed: false, formats: [Format.QRCode] })
  } catch (reason) {
    throw new Error(
      messageFromError(
        reason,
        'The camera closed before a QR code was read. Try again or enter the details by hand.',
      ),
    )
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(result.content)
  } catch {
    throw new Error('That QR code is not a YieldTrack pairing code.')
  }

  const payload = parsed as Partial<PairingPayload>
  if (
    typeof payload.url !== 'string' ||
    typeof payload.code !== 'string' ||
    typeof payload.fingerprint !== 'string'
  ) {
    throw new Error('That QR code is missing the server details.')
  }

  return {
    v: payload.v ?? 1,
    url: payload.url,
    code: payload.code,
    fingerprint: payload.fingerprint,
  }
}
