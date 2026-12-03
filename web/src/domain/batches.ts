import type { BatchStatus, PublicBatch } from './types'

export type BatchFilter = 'active' | 'completed'
export type StatusTone = 'neutral' | 'accent' | 'success' | 'danger'

const LABELS: Record<BatchStatus, string> = {
  Queued: 'In queue',
  InProgress: 'On the line',
  Completed: 'Returned',
  Cancelled: 'Cancelled',
}

const TONES: Record<BatchStatus, StatusTone> = {
  Queued: 'neutral',
  InProgress: 'accent',
  Completed: 'success',
  Cancelled: 'danger',
}

export function statusLabel(status: BatchStatus): string {
  return LABELS[status]
}

export function statusTone(status: BatchStatus): StatusTone {
  return TONES[status]
}

export function filterBatches(
  batches: readonly PublicBatch[],
  filter: BatchFilter,
): PublicBatch[] {
  if (filter === 'completed') {
    return batches
      .filter((batch) => batch.status === 'Completed')
      .sort((a, b) => {
        const aTime = a.completedAt ?? a.receivedDate
        const bTime = b.completedAt ?? b.receivedDate
        return bTime.localeCompare(aTime)
      })
  }

  return batches
    .filter((batch) => batch.status === 'InProgress' || batch.status === 'Queued')
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === 'InProgress' ? -1 : 1
      }

      return a.receivedDate.localeCompare(b.receivedDate)
    })
}
