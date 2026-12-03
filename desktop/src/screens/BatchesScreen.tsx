import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { RegisterBatchDialog } from '../components/RegisterBatchDialog'
import { StatusPill } from '../components/StatusPill'
import type { BatchOverview, NewBatchInput, OptionRow } from '../data/types'
import { statusLabel } from '../domain/batchStatus'
import { formatDate, relativeTime } from '../domain/time'
import { BatchStatus } from '../domain/types'
import { stageText } from '../display'

type Filter = 'all' | 'queued' | 'inprogress' | 'completed'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All batches' },
  { id: 'inprogress', label: 'In progress' },
  { id: 'queued', label: 'Queued' },
  { id: 'completed', label: 'Completed' },
]

export function BatchesScreen({
  batches,
  now,
  owners = [],
  kinds = [],
  onRegister,
  actionMessage,
  actionError,
}: {
  batches: BatchOverview[]
  now: Date
  owners?: OptionRow[]
  kinds?: OptionRow[]
  onRegister?: (input: NewBatchInput) => Promise<void> | void
  actionMessage?: string | null
  actionError?: string | null
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [registering, setRegistering] = useState(false)

  const counts = useMemo(() => {
    return {
      all: batches.length,
      queued: batches.filter((batch) => batch.status === BatchStatus.Queued).length,
      inprogress: batches.filter((batch) => batch.status === BatchStatus.InProgress).length,
      completed: batches.filter((batch) => batch.status === BatchStatus.Completed).length,
    }
  }, [batches])

  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()

    return batches.filter((batch) => {
      if (filter === 'queued' && batch.status !== BatchStatus.Queued) return false
      if (filter === 'inprogress' && batch.status !== BatchStatus.InProgress) return false
      if (filter === 'completed' && batch.status !== BatchStatus.Completed) return false
      if (!needle) return true

      return [batch.batchNumber, batch.ownerName, batch.kindName]
        .join(' ')
        .toLocaleLowerCase()
        .includes(needle)
    })
  }, [batches, filter, query])

  return (
    <div className="page">
      <PageHeader
        description={`${counts.inprogress} on the line · ${counts.queued} waiting · ${counts.completed} returned`}
        eyebrow="Batch book"
        title="Batches"
        actions={
          onRegister ? (
            <button
              className="button button--primary"
              disabled={owners.length === 0 || kinds.length === 0}
              onClick={() => setRegistering(true)}
              title={
                owners.length === 0
                  ? 'Add an owner before registering a batch'
                  : 'Register a new batch'
              }
              type="button"
            >
              <Plus size={16} aria-hidden="true" />
              Register batch
            </button>
          ) : null
        }
      />

      {actionMessage ? <div className="inline-success">{actionMessage}</div> : null}
      {actionError ? <div className="inline-error">{actionError}</div> : null}

      <section className="panel">
        <div className="toolbar">
          <label className="search">
            <Search size={16} aria-hidden="true" />
            <input
              aria-label="Search batches"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search batch number, owner or kind"
              role="searchbox"
              type="search"
              value={query}
            />
          </label>

          <div className="tabs" role="group" aria-label="Filter batches">
            {FILTERS.map((item) => (
              <button
                aria-pressed={filter === item.id}
                className="tab"
                key={item.id}
                onClick={() => setFilter(item.id)}
                type="button"
              >
                {item.label}
                <span className="tab__count">{counts[item.id]}</span>
              </button>
            ))}
          </div>
        </div>

        {visible.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Owner</th>
                  <th>Kind</th>
                  <th className="numeric">Head</th>
                  <th>Status</th>
                  <th>Stage</th>
                  <th>Received</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((batch) => (
                  <tr key={batch.id}>
                    <td>
                      <Link className="row-link row-link--strong" to={`/batches/${batch.id}`}>
                        {batch.batchNumber}
                      </Link>
                    </td>
                    <td>{batch.ownerName}</td>
                    <td>{batch.kindName}</td>
                    <td className="numeric">{batch.headCount}</td>
                    <td>
                      <StatusPill status={batch.status} />
                    </td>
                    <td>{stageText(batch)}</td>
                    <td>{formatDate(batch.receivedDate)}</td>
                    <td className="muted">{relativeTime(batch.updatedAt, now)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <strong>No batches match this view</strong>
            <p className="muted">Try a different status or search term.</p>
          </div>
        )}

        <p className="table-footnote">
          {visible.length} of {batches.length} batches · {statusLabel(BatchStatus.InProgress)}{' '}
          rows update as stages close
        </p>
      </section>

      {registering && onRegister ? (
        <RegisterBatchDialog
          kinds={kinds}
          onClose={() => setRegistering(false)}
          onSubmit={onRegister}
          owners={owners}
        />
      ) : null}
    </div>
  )
}
