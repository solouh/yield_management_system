import { useCallback, useState } from 'react'
import { BatchesScreen } from '../screens/BatchesScreen'
import { ErrorState, LoadingState } from '../components/States'
import { repository } from '../data/repository'
import type { NewBatchInput } from '../data/types'
import { useAsync } from '../hooks/useAsync'
import { useNow } from '../useNow'

interface BatchesData {
  batches: Awaited<ReturnType<typeof repository.listBatches>>
  owners: Awaited<ReturnType<typeof repository.listOwners>>
  kinds: Awaited<ReturnType<typeof repository.listAnimalKinds>>
}

export function BatchesPage() {
  const now = useNow()
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const load = useCallback(async (): Promise<BatchesData> => {
    const [batches, owners, kinds] = await Promise.all([
      repository.listBatches(),
      repository.listOwners(),
      repository.listAnimalKinds(),
    ])
    return { batches, owners, kinds }
  }, [])
  const state = useAsync(load, [load])

  async function register(input: NewBatchInput) {
    setActionError(null)
    try {
      const batch = await repository.registerBatch(input)
      setActionMessage(`${batch.batchNumber} was added to the queue.`)
      state.reload()
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason)
      setActionError(message)
      throw new Error(message)
    }
  }

  if (state.loading) return <LoadingState label="Reading the batch book…" />
  if (state.error || !state.data) {
    return <ErrorState message={state.error ?? 'No batches returned.'} onRetry={state.reload} />
  }

  return (
    <BatchesScreen
      actionError={actionError}
      actionMessage={actionMessage}
      batches={state.data.batches}
      kinds={state.data.kinds}
      now={now}
      onRegister={register}
      owners={state.data.owners}
    />
  )
}
