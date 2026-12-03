import { useState } from 'react'
import { AlertTriangle, Check, HeartPulse, Inbox, Skull, X } from 'lucide-react'
import { CloudInbox } from '../components/CloudInbox'
import { PageHeader } from '../components/PageHeader'
import type { AnimalCondition, CloudSubmission, EmployeeSubmission } from '../data/types'
import { relativeTime } from '../domain/time'
import { formatWeight } from '../domain/weightUnits'
import { WeightUnit } from '../domain/types'

function submissionStatus(status: EmployeeSubmission['status']): string {
  if (status === 1) return 'Applied'
  if (status === 2) return 'Rejected'
  return 'Pending review'
}

function statusTone(status: EmployeeSubmission['status']): 'neutral' | 'accent' | 'success' | 'danger' {
  if (status === 1) return 'success'
  if (status === 2) return 'danger'
  return 'accent'
}

function ConditionMark({ condition }: { condition: AnimalCondition }) {
  if (condition === 'dead') {
    return (
      <span className="condition-label condition-label--dead">
        <Skull size={12} aria-hidden="true" /> Dead
      </span>
    )
  }
  if (condition === 'limping') {
    return (
      <span className="condition-label condition-label--limping">
        <AlertTriangle size={12} aria-hidden="true" /> Limping
      </span>
    )
  }
  return (
    <span className="condition-label condition-label--healthy">
      <HeartPulse size={12} aria-hidden="true" /> Healthy
    </span>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="arrival-stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

export function ArrivalsScreen({
  submissions,
  now,
  onApprove,
  onReject,
  canReview = true,
  cloudSubmissions = [],
  cloudLoading = false,
  cloudError = null,
  onRefreshCloud,
  onApplyCloud,
}: {
  submissions: EmployeeSubmission[]
  now: Date
  onApprove: (id: string) => Promise<void> | void
  onReject: (id: string, note: string) => Promise<void> | void
  canReview?: boolean
  cloudSubmissions?: CloudSubmission[]
  cloudLoading?: boolean
  cloudError?: string | null
  onRefreshCloud?: () => Promise<void> | void
  onApplyCloud?: (id: string) => Promise<void> | void
}) {
  const pending = submissions.filter((submission) => submission.status === 0)
  const reviewed = submissions.filter((submission) => submission.status !== 0)
  const [selectedId, setSelectedId] = useState(pending[0]?.id ?? submissions[0]?.id ?? '')
  const [rejecting, setRejecting] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const selected = submissions.find((submission) => submission.id === selectedId) ?? null
  const totalWeight = selected
    ? selected.animals.reduce((total, animal) => total + animal.liveWeightKg, 0)
    : 0
  const limpingCount = selected
    ? selected.animals.filter((animal) => animal.condition === 'limping').length
    : 0

  function choose(id: string) {
    setSelectedId(id)
    setRejecting(false)
    setNote('')
  }

  async function approve() {
    if (!selected || selected.status !== 0) return
    setBusy(true)
    try {
      await onApprove(selected.id)
    } finally {
      setBusy(false)
    }
  }

  async function reject() {
    if (!selected || selected.status !== 0 || note.trim() === '') return
    setBusy(true)
    try {
      await onReject(selected.id, note.trim())
      setRejecting(false)
      setNote('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <PageHeader
        description={`${pending.length} waiting · ${reviewed.length} reviewed`}
        eyebrow="Tablet inbox"
        title="Tablet arrivals"
      />

      {onRefreshCloud && onApplyCloud ? (
        <CloudInbox
          error={cloudError}
          loading={cloudLoading}
          now={now}
          onApply={onApplyCloud}
          onRefresh={onRefreshCloud}
          submissions={cloudSubmissions}
        />
      ) : null}

      {submissions.length === 0 ? (
        <section className="empty-state empty-state--large">
          <Inbox size={28} aria-hidden="true" />
          <strong>No tablet arrivals yet</strong>
          <p className="muted">
            Arrival submissions appear here when a paired tablet saves them.
          </p>
        </section>
      ) : (
        <div className="arrivals-grid">
          <section className="panel arrivals-list">
            <div className="panel__heading">
              <h2>Inbox</h2>
              <span className="muted">{submissions.length} submissions</span>
            </div>

            <div className="submission-list">
              {submissions.map((submission) => (
                <button
                  aria-pressed={selectedId === submission.id}
                  className="submission-card"
                  key={submission.id}
                  onClick={() => choose(submission.id)}
                  type="button"
                >
                  <span className="submission-card__main">
                    <strong>{submission.batchNumber}</strong>
                    <span className="muted">
                      {submission.ownerName} · {submission.kindName}
                    </span>
                  </span>
                  <span className="submission-card__meta">
                    <span className={`status-pill status-pill--${statusTone(submission.status)}`}>
                      <span className="status-pill__dot" aria-hidden="true" />
                      {submissionStatus(submission.status)}
                    </span>
                    <span className="muted">{relativeTime(submission.recordedAt, now)}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          {selected ? (
            <section className="panel arrival-review">
              <div className="arrival-review__header">
                <div>
                  <p className="eyebrow">Arrival submission</p>
                  <h2>{selected.batchNumber}</h2>
                  <p className="muted">
                    {selected.ownerName} · {selected.kindName} · {selected.headCount} head
                  </p>
                </div>
                <span className={`status-pill status-pill--${statusTone(selected.status)}`}>
                  <span className="status-pill__dot" aria-hidden="true" />
                  {submissionStatus(selected.status)}
                </span>
              </div>

              <div className="arrival-device">
                <span>
                  <strong>{selected.deviceId}</strong>
                  <span className="muted">Paired tablet</span>
                </span>
                <span>
                  <strong>{selected.recordedByName ?? 'Unattributed'}</strong>
                  <span className="muted">Recorded by</span>
                </span>
                <span>
                  <strong>{relativeTime(selected.recordedAt, now)}</strong>
                  <span className="muted">Recorded on tablet</span>
                </span>
              </div>

              <div className="arrival-stats">
                <Stat label="Received" value={`${selected.headCount} head`} />
                <Stat label="Limping" value={`${limpingCount} flagged`} />
                <Stat label="Dead on arrival" value={`${selected.deadCount} dead`} />
                <Stat
                  label="Owner live weight"
                  value={formatWeight(totalWeight, WeightUnit.Kilograms)}
                />
              </div>

              {selected.notes ? <p className="arrival-note">{selected.notes}</p> : null}

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="numeric">#</th>
                      <th>Tag</th>
                      <th className="numeric">Live weight</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.animals.map((animal, index) => (
                      <tr key={`${selected.id}-${index}`}>
                        <td className="numeric">{index + 1}</td>
                        <td>{animal.tagNumber ?? `Auto ${String(index + 1).padStart(3, '0')}`}</td>
                        <td className="numeric">
                          {formatWeight(animal.liveWeightKg, WeightUnit.Kilograms)}
                        </td>
                        <td>
                          <ConditionMark condition={animal.condition} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {selected.status === 0 ? (
                canReview ? (
                  <div className="arrival-actions">
                    {rejecting ? (
                      <div className="reject-box">
                        <label className="field">
                          <span>Reason for rejection</span>
                          <textarea
                            onChange={(event) => setNote(event.target.value)}
                            rows={3}
                            value={note}
                          />
                        </label>
                        <div className="reject-box__actions">
                          <button
                            className="button button--ghost"
                            disabled={busy || note.trim() === ''}
                            onClick={reject}
                            type="button"
                          >
                            <X size={15} aria-hidden="true" />
                            Confirm rejection
                          </button>
                          <button
                            className="button button--ghost"
                            onClick={() => {
                              setRejecting(false)
                              setNote('')
                            }}
                            type="button"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          className="button button--primary"
                          disabled={busy}
                          onClick={approve}
                          type="button"
                        >
                          <Check size={16} aria-hidden="true" />
                          Approve arrival
                        </button>
                        <button
                          className="button button--ghost"
                          disabled={busy}
                          onClick={() => setRejecting(true)}
                          type="button"
                        >
                          <X size={16} aria-hidden="true" />
                          Reject arrival
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="arrival-reviewed">
                    <p>The Booking officer reviews and applies pending arrivals.</p>
                  </div>
                )
              ) : (
                <div className="arrival-reviewed">
                  <p>
                    {selected.status === 1
                      ? `Applied to the batch${selected.appliedAt ? ` · ${relativeTime(selected.appliedAt, now)}` : ''}.`
                      : 'This arrival was rejected.'}
                  </p>
                  {selected.reviewNote ? <p className="muted">{selected.reviewNote}</p> : null}
                </div>
              )}
            </section>
          ) : null}
        </div>
      )}
    </div>
  )
}
