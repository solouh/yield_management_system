import { useState } from 'react'
import { AlertTriangle, Check, ChevronLeft, HeartPulse, Inbox, Skull, X } from 'lucide-react'
import { CloudInbox } from '../components/CloudInbox'
import { PageHeader } from '../components/PageHeader'
import { TABLE_PAGE_SIZE, TablePagination, TableSearch } from '../components/TableControls'
import type { AnimalCondition, CloudSubmission, EmployeeSubmission } from '../data/types'
import { parseTimestamp, relativeTime, toDateOnly } from '../domain/time'
import { WeightUnit } from '../domain/types'
import { formatWeight } from '../domain/weightUnits'

type StatusTab = 'pending' | 'applied' | 'rejected'

const STATUS_TABS: StatusTab[] = ['pending', 'applied', 'rejected']

const TAB_LABELS: Record<StatusTab, string> = {
  pending: 'Needs review',
  applied: 'Applied',
  rejected: 'Rejected',
}

const TAB_STATUS: Record<StatusTab, EmployeeSubmission['status']> = {
  pending: 0,
  applied: 1,
  rejected: 2,
}

function statusTone(status: EmployeeSubmission['status']): StatusTab {
  if (status === 0) return 'pending'
  if (status === 1) return 'applied'
  return 'rejected'
}

function statusLabel(status: EmployeeSubmission['status']): string {
  if (status === 0) return 'Pending review'
  if (status === 1) return 'Applied'
  return 'Rejected'
}

function submissionWeight(submission: EmployeeSubmission): number {
  return submission.animals.reduce((total, animal) => total + animal.liveWeightKg, 0)
}

function limpingCount(submission: EmployeeSubmission): number {
  return submission.animals.filter((animal) => animal.condition === 'limping').length
}

function statusNote(submission: EmployeeSubmission, now: Date): string {
  if (submission.status === 0) {
    return 'Waiting for the Booking officer to approve this arrival.'
  }
  if (submission.status === 1) {
    return submission.appliedAt
      ? `Applied to the batch · ${relativeTime(submission.appliedAt, now)}.`
      : 'Applied to the batch.'
  }
  return 'This arrival was rejected.'
}

function emptyMessage(tab: StatusTab): { title: string; copy: string } {
  if (tab === 'pending') {
    return {
      title: 'No arrivals waiting for review',
      copy: 'New tablet arrivals appear here when a paired device saves them.',
    }
  }
  if (tab === 'applied') {
    return {
      title: 'No applied arrivals yet',
      copy: 'Approved arrivals move here once their weights are applied to a batch.',
    }
  }
  return {
    title: 'No rejected arrivals',
    copy: 'Rejected submissions stay here for the audit trail.',
  }
}

function arrivalMatches(submission: EmployeeSubmission, query: string): boolean {
  const haystack = [
    submission.batchNumber,
    submission.ownerName,
    submission.kindName,
    submission.deviceId,
    submission.recordedByName ?? '',
    statusLabel(submission.status),
    submission.deadCount > 0 ? 'dead' : '',
    limpingCount(submission) > 0 ? 'limping' : '',
  ]
    .join(' ')
    .toLowerCase()

  return haystack.includes(query)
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

function StatusBadge({ status }: { status: EmployeeSubmission['status'] }) {
  return (
    <span className={`arrival-status arrival-status--${statusTone(status)}`}>
      <span className="arrival-status__dot" aria-hidden="true" />
      {statusLabel(status)}
    </span>
  )
}

function SubmissionFlags({ submission }: { submission: EmployeeSubmission }) {
  const limping = limpingCount(submission)

  if (limping === 0 && submission.deadCount === 0) {
    return (
      <span className="arrival-flags">
        <span className="arrival-flag arrival-flag--quiet">Healthy</span>
      </span>
    )
  }

  return (
    <span className="arrival-flags">
      {limping > 0 ? (
        <span className="arrival-flag arrival-flag--warn">{limping} limping</span>
      ) : null}
      {submission.deadCount > 0 ? (
        <span className="arrival-flag arrival-flag--danger">{submission.deadCount} dead</span>
      ) : null}
    </span>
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
  const [tab, setTab] = useState<StatusTab>('pending')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [rejecting, setRejecting] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [tagPage, setTagPage] = useState(1)

  const pending = submissions.filter((submission) => submission.status === 0)
  const applied = submissions.filter((submission) => submission.status === 1)
  const rejected = submissions.filter((submission) => submission.status === 2)
  const tabSubmissions = submissions.filter(
    (submission) => submission.status === TAB_STATUS[tab],
  )
  const searchTerm = search.trim().toLowerCase()
  const filteredSubmissions = searchTerm
    ? tabSubmissions.filter((submission) => arrivalMatches(submission, searchTerm))
    : tabSubmissions
  const pageCount = Math.max(1, Math.ceil(filteredSubmissions.length / TABLE_PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageStart = (currentPage - 1) * TABLE_PAGE_SIZE
  const pageSubmissions = filteredSubmissions.slice(pageStart, pageStart + TABLE_PAGE_SIZE)
  const selected = selectedId
    ? submissions.find((submission) => submission.id === selectedId) ?? null
    : null

  const totalWeight = selected ? submissionWeight(selected) : 0
  const limping = selected ? limpingCount(selected) : 0
  const tagPageCount = selected
    ? Math.max(1, Math.ceil(selected.animals.length / TABLE_PAGE_SIZE))
    : 1
  const currentTagPage = Math.min(tagPage, tagPageCount)
  const tagStart = (currentTagPage - 1) * TABLE_PAGE_SIZE
  const tagAnimals = selected
    ? selected.animals.slice(tagStart, tagStart + TABLE_PAGE_SIZE)
    : []
  const oldestPending = pending.reduce<EmployeeSubmission | null>((oldest, submission) => {
    if (!oldest) return submission
    return parseTimestamp(submission.recordedAt) < parseTimestamp(oldest.recordedAt)
      ? submission
      : oldest
  }, null)
  const pendingHead = pending.reduce((total, submission) => total + submission.headCount, 0)
  const pendingFlags = pending.reduce(
    (total, submission) => total + submission.deadCount + limpingCount(submission),
    0,
  )
  const appliedToday = applied.filter(
    (submission) =>
      submission.appliedAt !== null &&
      toDateOnly(parseTimestamp(submission.appliedAt)) === toDateOnly(now),
  ).length

  const counts: Record<StatusTab, number> = {
    pending: pending.length,
    applied: applied.length,
    rejected: rejected.length,
  }

  function open(id: string) {
    setSelectedId(id)
    setRejecting(false)
    setNote('')
    setTagPage(1)
  }

  function close() {
    setSelectedId(null)
    setRejecting(false)
    setNote('')
  }

  function changeTab(next: StatusTab) {
    setTab(next)
    setPage(1)
  }

  function changeSearch(next: string) {
    setSearch(next)
    setPage(1)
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

  if (selected) {
    const applySummary =
      selected.status === 0 ? (
        <>
          Approval applies{' '}
          <strong>
            {selected.headCount} head · {formatWeight(totalWeight, WeightUnit.Kilograms)}
          </strong>
          .
        </>
      ) : selected.status === 1 ? (
        <>
          Applied{' '}
          <strong>
            {selected.headCount} head · {formatWeight(totalWeight, WeightUnit.Kilograms)}
          </strong>{' '}
          to the batch.
        </>
      ) : (
        <>No weights were applied for this rejected arrival.</>
      )

    return (
      <div className="page">
        <button className="back-link arrival-back" onClick={close} type="button">
          <ChevronLeft size={14} aria-hidden="true" />
          Back to arrivals
        </button>

        <PageHeader
          actions={<StatusBadge status={selected.status} />}
          description={
            <>
              {selected.ownerName} · {selected.kindName} · {selected.headCount} head
              <span className="arrival-status-note">{statusNote(selected, now)}</span>
            </>
          }
          eyebrow="Arrival review"
          title={selected.batchNumber}
        />

        <section className="arrival-summary" aria-label="Arrival summary">
          <div>
            <span>Received</span>
            <strong>{selected.headCount} head</strong>
          </div>
          <div>
            <span>Limping</span>
            <strong className={limping > 0 ? 'arrival-summary__warn' : undefined}>
              {limping} flagged
            </strong>
          </div>
          <div>
            <span>Dead on arrival</span>
            <strong className={selected.deadCount > 0 ? 'arrival-summary__danger' : undefined}>
              {selected.deadCount} dead
            </strong>
          </div>
          <div>
            <span>Owner live weight</span>
            <strong>{formatWeight(totalWeight, WeightUnit.Kilograms)}</strong>
          </div>
        </section>

        <div className="arrival-detail-grid">
          <section className="panel">
            <div className="panel__heading">
              <h2>Arrival record</h2>
              <span className="muted">
                {selected.deviceId} · {selected.recordedByName ?? 'Unattributed'} ·{' '}
                {relativeTime(selected.recordedAt, now)}
              </span>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="numeric">#</th>
                    <th>Tag</th>
                    <th className="numeric">Live weight</th>
                    <th>Condition</th>
                  </tr>
                </thead>
                <tbody>
                  {tagAnimals.map((animal, index) => {
                    const absoluteIndex = tagStart + index + 1
                    return (
                      <tr key={`${selected.id}-${absoluteIndex}`}>
                        <td className="numeric">{absoluteIndex}</td>
                        <td>
                          {animal.tagNumber ??
                            `Auto ${String(absoluteIndex).padStart(3, '0')}`}
                        </td>
                        <td className="numeric">
                          {formatWeight(animal.liveWeightKg, WeightUnit.Kilograms)}
                        </td>
                        <td>
                          <ConditionMark condition={animal.condition} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {selected.animals.length > 0 ? (
              <TablePagination
                itemLabel="tags"
                onPageChange={setTagPage}
                page={currentTagPage}
                pageCount={tagPageCount}
                pageSize={TABLE_PAGE_SIZE}
                total={selected.animals.length}
              />
            ) : null}
          </section>

          <aside className="panel arrival-decision">
            <div className="panel__heading">
              <h2>{selected.status === 0 ? 'Review decision' : 'Review outcome'}</h2>
            </div>

            {selected.notes ? (
              <p className="arrival-owner-note">Owner note: {selected.notes}</p>
            ) : (
              <p className="muted">No owner note for this arrival.</p>
            )}

            <p className="arrival-apply">{applySummary}</p>

            {selected.status === 0 ? (
              canReview ? (
                rejecting ? (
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
                  <div className="arrival-decision-actions">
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
                      className="arrival-reject-link"
                      disabled={busy}
                      onClick={() => setRejecting(true)}
                      type="button"
                    >
                      <X size={14} aria-hidden="true" />
                      Reject arrival
                    </button>
                  </div>
                )
              ) : (
                <div className="arrival-outcome">
                  <p>The Booking officer reviews and applies pending arrivals.</p>
                </div>
              )
            ) : (
              <div className="arrival-outcome">
                {selected.status === 1 ? (
                  <p>The weights are now in the batch.</p>
                ) : (
                  <>
                    <p>This arrival was rejected.</p>
                    {selected.reviewNote ? <p className="muted">{selected.reviewNote}</p> : null}
                  </>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    )
  }

  const empty = searchTerm
    ? {
        title: 'No matching arrivals',
        copy: `No batches, owners, kinds or tablets match “${search.trim()}”.`,
      }
    : emptyMessage(tab)

  return (
    <div className="page">
      <PageHeader
        description={
          pending.length > 0
            ? `${pending.length} ${
                pending.length === 1 ? 'arrival needs' : 'arrivals need'
              } review${oldestPending ? ` · oldest ${relativeTime(oldestPending.recordedAt, now)}` : ''}`
            : 'No arrivals waiting for review.'
        }
        eyebrow="Tablet inbox"
        title="Tablet arrivals"
      />

      <section className="arrival-summary-line" aria-label="Arrival summary">
        <span>
          <strong>{pending.length}</strong> awaiting review
        </span>
        <span>
          <strong>{pendingHead}</strong> head received
        </span>
        <span>
          <strong>{pendingFlags}</strong> health {pendingFlags === 1 ? 'flag' : 'flags'}
        </span>
        <span>
          <strong>{appliedToday}</strong> applied today
        </span>
      </section>

      <section className="panel arrival-panel">
        <div className="arrival-panel__head">
          <div className="arrival-tabs" role="tablist" aria-label="Arrival status">
            {STATUS_TABS.map((key) => (
              <button
                aria-selected={tab === key}
                className={`arrival-tab arrival-tab--${key}${
                  tab === key ? ' arrival-tab--active' : ''
                }`}
                key={key}
                onClick={() => changeTab(key)}
                role="tab"
                type="button"
              >
                <span className="arrival-tab__dot" aria-hidden="true" />
                {TAB_LABELS[key]} <b>{counts[key]}</b>
              </button>
            ))}
          </div>
          <div className="table-tools">
            <TableSearch
              label="Search arrivals"
              onChange={changeSearch}
              placeholder="Batch, owner, kind…"
              value={search}
            />
            <span className="muted">
              {filteredSubmissions.length}{' '}
              {filteredSubmissions.length === 1 ? 'submission' : 'submissions'}
            </span>
          </div>
        </div>

        <div id="arrival-tabpanel" role="tabpanel">
          {filteredSubmissions.length === 0 ? (
            <div className="arrival-empty">
              <Inbox size={22} aria-hidden="true" />
              <strong>{empty.title}</strong>
              <p className="muted">{empty.copy}</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table arrival-table">
                <thead>
                  <tr>
                    <th>Batch</th>
                    <th>Owner</th>
                    <th className="numeric">Head</th>
                    <th className="numeric">Live weight</th>
                    <th>Status</th>
                    <th>Recorded</th>
                    <th aria-label="Open arrival" />
                  </tr>
                </thead>
                <tbody>
                  {pageSubmissions.map((submission) => (
                    <tr
                      key={submission.id}
                      onClick={() => open(submission.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          open(submission.id)
                        }
                      }}
                      tabIndex={0}
                    >
                      <td>
                        <span className="arrival-batch">{submission.batchNumber}</span>
                      </td>
                      <td>
                        <span className="arrival-owner">{submission.ownerName}</span>
                        <span className="arrival-sub">{submission.kindName}</span>
                      </td>
                      <td className="numeric">{submission.headCount}</td>
                      <td className="numeric">
                        {formatWeight(submissionWeight(submission), WeightUnit.Kilograms, 0)}
                      </td>
                      <td>
                        <StatusBadge status={submission.status} />
                        <SubmissionFlags submission={submission} />
                      </td>
                      <td>{relativeTime(submission.recordedAt, now)}</td>
                      <td>
                        <button
                          aria-label={`${
                            submission.status === 0 ? 'Review' : 'View'
                          } ${submission.batchNumber}`}
                          className="arrival-row-action"
                          onClick={(event) => {
                            event.stopPropagation()
                            open(submission.id)
                          }}
                          type="button"
                        >
                          {submission.status === 0 ? 'Review' : 'View'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {filteredSubmissions.length > 0 ? (
            <TablePagination
              itemLabel="submissions"
              onPageChange={setPage}
              page={currentPage}
              pageCount={pageCount}
              pageSize={TABLE_PAGE_SIZE}
              total={filteredSubmissions.length}
            />
          ) : null}
        </div>
      </section>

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
    </div>
  )
}
