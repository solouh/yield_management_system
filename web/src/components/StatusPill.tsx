import { statusLabel, statusTone } from '../domain/batches'
import type { BatchStatus } from '../domain/types'

export function StatusPill({ status }: { status: BatchStatus }) {
  return (
    <span className={`status-pill status-pill--${statusTone(status)}`}>
      <span className="status-pill__dot" aria-hidden="true" />
      {statusLabel(status)}
    </span>
  )
}
