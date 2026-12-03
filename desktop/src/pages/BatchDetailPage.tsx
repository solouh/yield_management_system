import { useCallback, useState } from 'react'
import { useParams } from 'react-router-dom'
import { BatchDetailScreen } from '../screens/BatchDetailScreen'
import { ErrorState, LoadingState } from '../components/States'
import { repository } from '../data/repository'
import type { OwnerAnimalInput, OwnerLinkInfo } from '../data/types'
import { useAsync } from '../hooks/useAsync'
import { useNow } from '../useNow'

export function BatchDetailPage() {
  const now = useNow()
  const { batchId } = useParams()
  const id = Number(batchId)
  const [busy, setBusy] = useState(false)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [ownerLink, setOwnerLink] = useState<OwnerLinkInfo | null>(null)
  const load = useCallback(
    () =>
      Number.isFinite(id)
        ? repository.getBatch(id)
        : Promise.reject(new Error('That batch id is not valid.')),
    [id],
  )
  const state = useAsync(load, [load])

  async function run(action: () => Promise<string>) {
    setBusy(true)
    setActionMessage(null)
    setActionError(null)
    try {
      setActionMessage(await action())
      state.reload()
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  async function saveOwnerDetails(animals: OwnerAnimalInput[]) {
    setBusy(true)
    setActionMessage(null)
    setActionError(null)
    try {
      await repository.saveOwnerDetails(id, animals)
      setActionMessage('Owner details locked. The arrival tablet now has this tag list.')
      state.reload()
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason)
      setActionError(message)
      throw new Error(message)
    } finally {
      setBusy(false)
    }
  }

  async function reopenOwnerDetails() {
    setBusy(true)
    setActionMessage(null)
    setActionError(null)
    try {
      await repository.reopenOwnerDetails(id)
      setActionMessage('Owner details reopened. Lock them again before the truck reaches Arrival.')
      state.reload()
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason)
      setActionError(message)
      throw new Error(message)
    } finally {
      setBusy(false)
    }
  }

  async function createOwnerLink() {
    setBusy(true)
    setActionMessage(null)
    setActionError(null)
    try {
      const link = await repository.createOwnerLink(id)
      setOwnerLink(link)
      setActionMessage('Owner link created. Send it to the batch owner.')
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason)
      setActionError(message)
      throw new Error(message)
    } finally {
      setBusy(false)
    }
  }

  if (!Number.isFinite(id)) {
    return <ErrorState message="That batch id is not valid." />
  }

  if (state.loading) return <LoadingState label="Reading the batch record…" />
  if (state.error || !state.data) {
    return <ErrorState message={state.error ?? 'Batch not found.'} onRetry={state.reload} />
  }

  return (
    <BatchDetailScreen
      actionError={actionError}
      actionMessage={actionMessage}
      busy={busy}
      detail={state.data}
      now={now}
      onAdvance={(batchId) => run(() => repository.advanceBatch(batchId))}
      onCreateOwnerLink={createOwnerLink}
      onReopenOwnerDetails={reopenOwnerDetails}
      onSaveOwnerDetails={saveOwnerDetails}
      onStart={(batchId) => run(() => repository.startBatch(batchId))}
      ownerLink={ownerLink}
    />
  )
}
