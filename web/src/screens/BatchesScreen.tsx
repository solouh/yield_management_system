import { useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { BatchCard } from '../components/BatchCard'
import { filterBatches, type BatchFilter } from '../domain/batches'
import { relativeTime } from '../domain/time'
import type { Owner, PublicBatch } from '../domain/types'

interface BatchesScreenProps {
  owner: Owner
  batches: PublicBatch[]
  now: Date
  onRefresh?: () => void
}

export function BatchesScreen({ owner, batches, now, onRefresh }: BatchesScreenProps) {
  const [filter, setFilter] = useState<BatchFilter>('active')
  const visible = useMemo(() => filterBatches(batches, filter), [batches, filter])
  const activeCount = filterBatches(batches, 'active').length
  const completedCount = filterBatches(batches, 'completed').length
  const latest = batches.reduce(
    (newest, batch) => (batch.updatedAt > newest ? batch.updatedAt : newest),
    batches[0]?.updatedAt ?? now.toISOString(),
  )

  return (
    <div className="screen">
      <header className="screen__header">
        <div>
          <p className="eyebrow">{owner.name}</p>
          <h1>
            Your <span className="accent-word">batches</span>
          </h1>
          <div className="title-dashes" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
          <p className="muted">
            {filter === 'active'
              ? `${activeCount} active · updated ${relativeTime(latest, now)}`
              : `${completedCount} returned · updated ${relativeTime(latest, now)}`}
          </p>
        </div>
        {onRefresh ? (
          <button className="icon-button" onClick={onRefresh} type="button" aria-label="Refresh batches">
            <RefreshCw size={18} aria-hidden="true" />
          </button>
        ) : null}
      </header>

      <div className="segmented" role="group" aria-label="Batch filter">
        <button
          aria-pressed={filter === 'active'}
          className="segmented__button"
          onClick={() => setFilter('active')}
          type="button"
        >
          Active
          <span className="segmented__count">{activeCount}</span>
        </button>
        <button
          aria-pressed={filter === 'completed'}
          className="segmented__button"
          onClick={() => setFilter('completed')}
          type="button"
        >
          Returned
          <span className="segmented__count">{completedCount}</span>
        </button>
      </div>

      <div className="batch-list">
        {visible.length > 0 ? (
          visible.map((batch) => <BatchCard batch={batch} key={batch.id} now={now} />)
        ) : (
          <div className="empty-state">
            <p className="empty-state__title">
              {filter === 'active' ? 'Nothing on the line right now' : 'No returned batches yet'}
            </p>
            <p className="muted">
              {filter === 'active'
                ? 'New batches appear here as soon as they are registered.'
                : 'Completed batches will show up here with their yield summary.'}
            </p>
          </div>
        )}
      </div>

      <p className="screen__footnote">Signed in as {owner.name}</p>
    </div>
  )
}
