import { useState } from 'react'
import { ArrowLeft, Check, ClipboardList, Mail, MapPin, Package, Phone, Play, Printer, Scale } from 'lucide-react'
import { Link } from 'react-router-dom'
import { OwnerDetailsPanel } from '../components/OwnerDetailsPanel'
import { OwnerLinkPanel } from '../components/OwnerLinkPanel'
import { PageHeader } from '../components/PageHeader'
import { StageStepper } from '../components/StageStepper'
import { StageTimeline } from '../components/StageTimeline'
import { StatusPill } from '../components/StatusPill'
import { TABLE_PAGE_SIZE, TablePagination, TableSearch } from '../components/TableControls'
import type { BatchDetailData, OwnerAnimalInput, OwnerLinkInfo } from '../data/types'
import { currentStage, progressFor, stageLabel, summarizeInspection } from '../domain/stages'
import { elapsedText, formatDate, formatDateTime, relativeTime } from '../domain/time'
import { BatchStatus, WeightUnit } from '../domain/types'
import { formatWeight } from '../domain/weightUnits'
import { percent, summarize } from '../domain/yield'
import { inspectionLabel, storageLabel } from '../display'

export function BatchDetailScreen({
  detail,
  now,
  weightUnit = WeightUnit.Kilograms,
  onStart,
  onAdvance,
  onSaveOwnerDetails,
  onReopenOwnerDetails,
  onCreateOwnerLink,
  onPrintIntake,
  onPrintRelease,
  onOpenMap,
  ownerLink = null,
  busy = false,
  actionMessage,
  actionError,
}: {
  detail: BatchDetailData
  now: Date
  weightUnit?: WeightUnit
  onStart?: (id: number) => Promise<void> | void
  onAdvance?: (id: number) => Promise<void> | void
  onSaveOwnerDetails?: (animals: OwnerAnimalInput[]) => Promise<void>
  onReopenOwnerDetails?: () => Promise<void>
  onCreateOwnerLink?: () => Promise<void>
  onPrintIntake?: () => Promise<void> | void
  onPrintRelease?: () => Promise<void> | void
  onOpenMap?: (url: string) => void
  ownerLink?: OwnerLinkInfo | null
  busy?: boolean
  actionMessage?: string | null
  actionError?: string | null
}) {
  const { overview, stages, animals, yieldLines, owner } = detail
  const [animalSearch, setAnimalSearch] = useState('')
  const [animalPage, setAnimalPage] = useState(1)
  const [lineSearch, setLineSearch] = useState('')
  const [linePage, setLinePage] = useState(1)
  const animalQuery = animalSearch.trim().toLowerCase()
  const lineQuery = lineSearch.trim().toLowerCase()
  const filteredAnimals = animalQuery
    ? animals.filter((animal) =>
        [
          animal.sequence,
          animal.tagNumber ?? '',
          inspectionLabel(animal.inspectionStatus),
          animal.inspectionNotes ?? '',
          animal.notes ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(animalQuery),
      )
    : animals
  const filteredLines = lineQuery
    ? yieldLines.filter((line) =>
        [
          line.sequence,
          line.cutName,
          storageLabel(line.storageType),
          line.isDisposed ? 'disposed' : 'in stock',
          formatDate(line.packDate),
          formatDate(line.expiryDate),
        ]
          .join(' ')
          .toLowerCase()
          .includes(lineQuery),
      )
    : yieldLines
  const animalPageCount = Math.max(1, Math.ceil(filteredAnimals.length / TABLE_PAGE_SIZE))
  const animalCurrentPage = Math.min(animalPage, animalPageCount)
  const animalStart = (animalCurrentPage - 1) * TABLE_PAGE_SIZE
  const pageAnimals = filteredAnimals.slice(animalStart, animalStart + TABLE_PAGE_SIZE)
  const linePageCount = Math.max(1, Math.ceil(filteredLines.length / TABLE_PAGE_SIZE))
  const lineCurrentPage = Math.min(linePage, linePageCount)
  const lineStart = (lineCurrentPage - 1) * TABLE_PAGE_SIZE
  const pageLines = filteredLines.slice(lineStart, lineStart + TABLE_PAGE_SIZE)
  const openStage = currentStage(stages)
  const progress = progressFor(stages)
  const inspection = summarizeInspection(animals)
  const batchSummary = summarize(
    animals.map((animal) => ({
      ...animal,
      yieldLines: yieldLines.filter((line) => line.animalId === animal.id),
    })),
  )
  const mapUrl =
    owner.latitude != null && owner.longitude != null
      ? `https://www.openstreetmap.org/?mlat=${owner.latitude}&mlon=${owner.longitude}#map=16/${owner.latitude}/${owner.longitude}`
      : null

  return (
    <div className="page">
      <Link className="back-link" to="/batches">
        <ArrowLeft size={15} aria-hidden="true" />
        All batches
      </Link>

      {actionMessage ? <div className="inline-success">{actionMessage}</div> : null}
      {actionError ? <div className="inline-error">{actionError}</div> : null}

      <PageHeader
        description={`${overview.ownerName} · ${overview.kindName} · ${overview.headCount} head · Received ${formatDate(overview.receivedDate)}`}
        eyebrow="Batch record"
        title={overview.batchNumber}
        actions={
          <div className="detail-actions">
            <StatusPill status={overview.status} />
            {onPrintIntake && overview.status !== BatchStatus.Cancelled ? (
              <button
                className="button button--ghost button--small"
                disabled={busy}
                onClick={() => onPrintIntake()}
                type="button"
              >
                <Printer size={14} aria-hidden="true" />
                Print intake
              </button>
            ) : null}
            {onPrintRelease && overview.status === BatchStatus.Completed ? (
              <button
                className="button button--ghost button--small"
                disabled={busy}
                onClick={() => onPrintRelease()}
                type="button"
              >
                <Printer size={14} aria-hidden="true" />
                Print release
              </button>
            ) : null}
            {overview.status === BatchStatus.Queued && onStart ? (
              <button
                className="button button--primary"
                disabled={busy}
                onClick={() => onStart(overview.id)}
                type="button"
              >
                <Play size={15} aria-hidden="true" />
                Start batch
              </button>
            ) : null}
            {overview.status === BatchStatus.InProgress && onAdvance ? (
              <button
                className="button button--primary"
                disabled={busy}
                onClick={() => onAdvance(overview.id)}
                type="button"
              >
                <Check size={15} aria-hidden="true" />
                Complete {overview.currentStage !== null ? stageLabel(overview.currentStage) : 'stage'}
              </button>
            ) : null}
          </div>
        }
      />

      <section className="summary-section">
        <div className="panel__heading">
          <h2>Batch summary</h2>
          <span className="muted">Final weights and pack totals</span>
        </div>
        <div className="summary-grid" aria-label="Batch summary">
          <div className="summary-card summary-card--mint">
            <span>Head</span>
            <strong>{overview.headCount}</strong>
            <small>{inspection.flagged} flagged</small>
          </div>
          <div className="summary-card summary-card--blue">
            <Scale size={15} aria-hidden="true" />
            <span>Live weight</span>
            <strong>{formatWeight(batchSummary.liveWeightKg, weightUnit)}</strong>
            <small>{animals.length} animals recorded</small>
          </div>
          <div className="summary-card summary-card--yellow">
            <Scale size={15} aria-hidden="true" />
            <span>Carcass</span>
            <strong>{formatWeight(batchSummary.carcassWeightKg, weightUnit)}</strong>
            <small>{batchSummary.carcassYieldPct}% carcass yield</small>
          </div>
          <div className="summary-card summary-card--purple">
            <Scale size={15} aria-hidden="true" />
            <span>Cuts</span>
            <strong>{formatWeight(batchSummary.cutWeightKg, weightUnit)}</strong>
            <small>{batchSummary.cutYieldPct}% cut yield</small>
          </div>
          <div className="summary-card summary-card--peach">
            <Package size={15} aria-hidden="true" />
            <span>Packages</span>
            <strong>{batchSummary.packages}</strong>
            <small>{batchSummary.wastePct}% waste</small>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel__heading">
          <h2>Owner &amp; location</h2>
          <span className="muted">
            {owner.bookingRef ? `Booking ${owner.bookingRef}` : 'No booking reference'}
            {owner.scheduledAt ? ` · ${formatDateTime(owner.scheduledAt)}` : ''}
          </span>
        </div>
        <div className="booking-owner-card">
          <div>
            <span className="muted">Contact</span>
            <strong>{owner.contactName || owner.name}</strong>
          </div>
          <a href={`tel:${owner.phone}`}>
            <Phone size={14} aria-hidden="true" />
            {owner.phone || 'No phone'}
          </a>
          <a href={`mailto:${owner.email}`}>
            <Mail size={14} aria-hidden="true" />
            {owner.email || 'No email'}
          </a>
          <span>
            <MapPin size={14} aria-hidden="true" />
            {owner.address || 'No address'}
          </span>
          {mapUrl ? (
            <a
              href={mapUrl}
              onClick={(event) => {
                event.preventDefault()
                if (onOpenMap) {
                  onOpenMap(mapUrl)
                } else {
                  window.open(mapUrl, '_blank', 'noopener')
                }
              }}
              rel="noreferrer"
              target="_blank"
            >
              Open farm pin on the map
            </a>
          ) : (
            <span className="muted">No map pin on the owner profile.</span>
          )}
        </div>
      </section>

      {onSaveOwnerDetails &&
      onReopenOwnerDetails &&
      overview.status !== BatchStatus.Completed &&
      overview.status !== BatchStatus.Cancelled ? (
        <OwnerDetailsPanel
          animals={animals}
          busy={busy}
          canEdit={overview.currentStage === null || overview.currentStage === 0}
          locked={overview.ownerDetailsLocked}
          onReopen={onReopenOwnerDetails}
          onSave={onSaveOwnerDetails}
          key={`${overview.id}-${overview.ownerDetailsLocked}-${animals.map((animal) => animal.tagNumber ?? '').join(',')}`}
        />
      ) : null}

      {onCreateOwnerLink &&
      overview.status !== BatchStatus.Completed &&
      overview.status !== BatchStatus.Cancelled ? (
        <OwnerLinkPanel
          batchNumber={overview.batchNumber}
          busy={busy}
          link={ownerLink}
          onCreate={onCreateOwnerLink}
        />
      ) : null}

      {openStage ? (
        <section className="live-stage">
          <div className="live-stage__heading">
            <div>
              <p className="eyebrow">Current stage</p>
              <h2>{stageLabel(openStage.stage)}</h2>
              <p className="muted">
                Step {progress.currentStep} of {progress.total} ·{' '}
                {elapsedText(openStage.startedAt, null, now)} in this stage
              </p>
            </div>
            <span className="live-stage__updated">
              Updated {relativeTime(overview.updatedAt, now)}
            </span>
          </div>
          <StageStepper stages={stages} />
        </section>
      ) : overview.status === BatchStatus.Completed ? (
        <section className="live-stage live-stage--done">
          <p className="eyebrow">Returned</p>
          <h2>Batch complete</h2>
          <p className="muted">
            Closed {overview.completedAt ? formatDateTime(overview.completedAt) : '—'} ·{' '}
            {progress.completed} of {progress.total} stages recorded
          </p>
          <StageStepper stages={stages} />
        </section>
      ) : null}

      <div className="detail-grid">
        <section className="panel">
          <div className="panel__heading">
            <h2>Process</h2>
            <span className="muted">
              {progress.completed} of {progress.total} stages
            </span>
          </div>
          <StageTimeline stages={stages} now={now} />
        </section>

        <section className="panel">
          <div className="panel__heading">
            <h2>Inspection</h2>
            <span className="muted">{animals.length} animals</span>
          </div>
          <div className="inspection-grid">
            <div>
              <span>Passed</span>
              <strong>{inspection.passed}</strong>
            </div>
            <div>
              <span>Pending</span>
              <strong>{inspection.pending}</strong>
            </div>
            <div>
              <span>Segregated</span>
              <strong>{inspection.segregated}</strong>
            </div>
            <div>
              <span>Dead on arrival</span>
              <strong>{inspection.deadOnArrival}</strong>
            </div>
          </div>
          <div className="panel__note">
            <ClipboardList size={15} aria-hidden="true" />
            Inspection results are recorded per animal from the desktop workspace.
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel__heading">
          <h2>Animals</h2>
          <span className="muted">{animals.length} on record</span>
        </div>
        <div className="table-toolbar">
          <TableSearch
            label="Search animals"
            onChange={(value) => {
              setAnimalSearch(value)
              setAnimalPage(1)
            }}
            placeholder="Tag, inspection…"
            value={animalSearch}
          />
          <span className="muted">
            {filteredAnimals.length} {filteredAnimals.length === 1 ? 'animal' : 'animals'}
          </span>
        </div>
        {filteredAnimals.length === 0 ? (
          <p className="muted">No animals match this search.</p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="numeric">#</th>
                    <th>Tag</th>
                    <th className="numeric">Live</th>
                    <th className="numeric">Carcass</th>
                    <th className="numeric">Carcass yield</th>
                    <th>Inspection</th>
                    <th className="numeric">Pkgs</th>
                  </tr>
                </thead>
                <tbody>
                  {pageAnimals.map((animal) => {
                    const lines = yieldLines.filter((line) => line.animalId === animal.id)
                    const packages = lines.reduce((total, line) => total + line.packages, 0)
                    const carcassPct =
                      animal.hotCarcassKg != null
                        ? percent(animal.hotCarcassKg, animal.liveWeightKg)
                        : null

                    return (
                      <tr key={animal.id}>
                        <td className="numeric">{animal.sequence}</td>
                        <td>{animal.tagNumber ?? '—'}</td>
                        <td className="numeric">
                          {formatWeight(animal.liveWeightKg, weightUnit)}
                        </td>
                        <td className="numeric">
                          {animal.hotCarcassKg != null
                            ? formatWeight(animal.hotCarcassKg, weightUnit)
                            : '—'}
                        </td>
                        <td className="numeric">{carcassPct != null ? `${carcassPct}%` : '—'}</td>
                        <td>{inspectionLabel(animal.inspectionStatus)}</td>
                        <td className="numeric">{packages}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <TablePagination
              itemLabel="animals"
              onPageChange={setAnimalPage}
              page={animalCurrentPage}
              pageCount={animalPageCount}
              pageSize={TABLE_PAGE_SIZE}
              total={filteredAnimals.length}
            />
          </>
        )}
      </section>

      <section className="panel">
        <div className="panel__heading">
          <h2>Yield lines</h2>
          <span className="muted">{yieldLines.length} packed lines</span>
        </div>
        <div className="table-toolbar">
          <TableSearch
            label="Search yield lines"
            onChange={(value) => {
              setLineSearch(value)
              setLinePage(1)
            }}
            placeholder="Cut, storage, status…"
            value={lineSearch}
          />
          <span className="muted">
            {filteredLines.length} {filteredLines.length === 1 ? 'line' : 'lines'}
          </span>
        </div>
        {filteredLines.length === 0 ? (
          <p className="muted">No yield lines match this search.</p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="numeric">Animal</th>
                    <th>Cut</th>
                    <th className="numeric">Weight</th>
                    <th className="numeric">Pkgs</th>
                    <th>Storage</th>
                    <th>Packed</th>
                    <th>Expiry</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pageLines.map((line) => (
                    <tr key={line.id}>
                      <td className="numeric">{line.sequence}</td>
                      <td>{line.cutName}</td>
                      <td className="numeric">{formatWeight(line.weightKg, weightUnit)}</td>
                      <td className="numeric">{line.packages}</td>
                      <td>{storageLabel(line.storageType)}</td>
                      <td>{formatDate(line.packDate)}</td>
                      <td>{formatDate(line.expiryDate)}</td>
                      <td>{line.isDisposed ? 'Disposed' : 'In stock'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <TablePagination
              itemLabel="yield lines"
              onPageChange={setLinePage}
              page={lineCurrentPage}
              pageCount={linePageCount}
              pageSize={TABLE_PAGE_SIZE}
              total={filteredLines.length}
            />
          </>
        )}
      </section>

      <p className="page-footnote">
        Intake sheets and release forms are printable PDF records. Full batch editing comes in the
        next slice.
      </p>
    </div>
  )
}
