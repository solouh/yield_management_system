import { RefreshCw } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { TablePagination, TableSearch } from '../components/TableControls'
import type { AuditPage } from '../data/types'
import { auditDetails, auditEntityLabel, auditLabel } from '../domain/audit'
import { formatDateTime, relativeTime } from '../domain/time'

export const ACTIVITY_PAGE_SIZE = 20

const ENTITY_OPTIONS = [
  { value: 'all', label: 'All records' },
  { value: 'booking', label: 'Bookings' },
  { value: 'batch', label: 'Batches' },
  { value: 'arrival', label: 'Arrivals' },
  { value: 'user', label: 'Users' },
]

export function ActivityScreen({
  data,
  loading,
  error,
  search,
  entityType,
  page,
  now,
  onSearchChange,
  onEntityTypeChange,
  onPageChange,
  onRetry,
}: {
  data: AuditPage | null
  loading: boolean
  error: string | null
  search: string
  entityType: string
  page: number
  now: Date
  onSearchChange: (value: string) => void
  onEntityTypeChange: (value: string) => void
  onPageChange: (page: number) => void
  onRetry: () => void
}) {
  const rows = data?.rows ?? []
  const total = data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / ACTIVITY_PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)

  return (
    <div className="page">
      <PageHeader
        actions={
          <button className="button button--ghost button--small" onClick={onRetry} type="button">
            <RefreshCw size={14} aria-hidden="true" />
            Refresh
          </button>
        }
        description="Every action on this PC, with the account that performed it."
        eyebrow="Admin audit"
        title="Activity"
      />

      <div className="table-toolbar">
        <div className="activity-filters">
          <TableSearch
            label="Search activity"
            onChange={onSearchChange}
            placeholder="User, action, record…"
            value={search}
          />
          <label className="activity-filter">
            <span className="muted">Record</span>
            <select
              aria-label="Filter by record type"
              onChange={(event) => onEntityTypeChange(event.target.value)}
              value={entityType}
            >
              {ENTITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <span className="muted">
          {total} {total === 1 ? 'event' : 'events'}
        </span>
      </div>

      <section className="panel activity-panel">
        {error ? <div className="inline-error">{error}</div> : null}

        {loading && !data ? <p className="muted">Reading activity…</p> : null}

        {!loading && !error && rows.length === 0 ? (
          <p className="muted">No activity matches these filters.</p>
        ) : null}

        {rows.length > 0 ? (
          <>
            <div className="table-wrap">
              <table className="data-table activity-table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Record</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((entry) => (
                    <tr key={entry.id}>
                      <td>
                        <span>{formatDateTime(entry.createdAt)}</span>
                        <span className="activity-sub">
                          {relativeTime(entry.createdAt, now)}
                        </span>
                      </td>
                      <td>
                        <span className="activity-user">
                          {entry.displayName ?? entry.username ?? 'System'}
                        </span>
                        {entry.displayName && entry.username ? (
                          <span className="activity-sub">@{entry.username}</span>
                        ) : null}
                      </td>
                      <td>{auditLabel(entry.action)}</td>
                      <td>
                        <span>{auditEntityLabel(entry.entityType)}</span>
                        {entry.entityId ? (
                          <span className="activity-sub activity-record" title={entry.entityId}>
                            {entry.entityId}
                          </span>
                        ) : null}
                      </td>
                      <td
                        className="activity-details"
                        title={auditDetails(entry.detailsJson)}
                      >
                        {auditDetails(entry.detailsJson)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <TablePagination
              itemLabel="events"
              onPageChange={onPageChange}
              page={currentPage}
              pageCount={pageCount}
              pageSize={ACTIVITY_PAGE_SIZE}
              total={total}
            />
          </>
        ) : null}

        {loading && data ? <p className="activity-updating">Updating activity…</p> : null}
      </section>
    </div>
  )
}
