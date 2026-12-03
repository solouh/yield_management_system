import { BatchStatus } from './types'

export type StatusTone = 'neutral' | 'accent' | 'success' | 'danger'

const LABELS: Record<BatchStatus, string> = {
  0: 'Queued',
  1: 'In progress',
  2: 'Completed',
  3: 'Cancelled',
}

const TONES: Record<BatchStatus, StatusTone> = {
  0: 'neutral',
  1: 'accent',
  2: 'success',
  3: 'danger',
}

export function statusLabel(status: BatchStatus): string {
  return LABELS[status]
}

export function statusTone(status: BatchStatus): StatusTone {
  return TONES[status]
}
