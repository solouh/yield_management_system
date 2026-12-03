import { useState } from 'react'
import { Cloud, RefreshCw } from 'lucide-react'
import type { CloudSubmission } from '../data/types'
import { relativeTime } from '../domain/time'

export function CloudInbox({
  submissions,
  now,
  loading,
  error,
  onRefresh,
  onApply,
}: {
  submissions: CloudSubmission[]
  now: Date
  loading: boolean
  error: string | null
  onRefresh: () => Promise<void> | void
  onApply: (id: string) => Promise<void> | void
}) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const [applyError, setApplyError] = useState<string | null>(null)

  async function apply(id: string) {
    setBusyId(id)
    setApplyError(null)
    try {
      await onApply(id)
    } catch (reason) {
      setApplyError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="panel cloud-inbox">
      <div className="panel__heading">
        <h2>
          <Cloud size={15} aria-hidden="true" />
          Owner lists
        </h2>
        <div className="cloud-inbox__actions">
          <span className="muted">{submissions.length} waiting</span>
          <button className="button button--ghost button--small" onClick={onRefresh} type="button">
            <RefreshCw size={14} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      {error ? <div className="inline-error">{error}</div> : null}
      {applyError ? <div className="inline-error">{applyError}</div> : null}

      {loading && submissions.length === 0 ? <p className="muted">Checking the owner cloud…</p> : null}

      {!loading && !error && submissions.length === 0 ? (
        <p className="muted">No owner lists waiting. New submissions appear here after the owner sends them.</p>
      ) : null}

      {submissions.map((submission) => (
        <article className="cloud-submission" key={submission.id}>
          <div className="cloud-submission__head">
            <div>
              <strong>
                {submission.batchNumber} · {submission.ownerName}
              </strong>
              <span className="muted">
                {submission.animalKind} · {submission.headCount} head ·{' '}
                {submission.totalWeightKg.toFixed(1)} kg · {relativeTime(submission.submittedAt, now)}
              </span>
              {submission.weightMode === 'total' ? (
                <span className="cloud-total-note">One total weight — split evenly across the head count</span>
              ) : null}
            </div>
            <button
              className="button button--primary button--small"
              disabled={busyId === submission.id}
              onClick={() => apply(submission.id)}
              type="button"
            >
              {busyId === submission.id ? 'Applying…' : 'Apply to batch'}
            </button>
          </div>

          <details>
            <summary>Review {submission.animals.length} tags</summary>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Tag</th>
                    <th>Live weight</th>
                  </tr>
                </thead>
                <tbody>
                  {submission.animals.map((animal, index) => (
                    <tr key={`${animal.tagNumber}-${index}`}>
                      <td>{index + 1}</td>
                      <td className="owner-tag">{animal.tagNumber}</td>
                      <td>{animal.liveWeightKg.toFixed(1)} kg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </article>
      ))}
    </section>
  )
}
