import { useCallback, useState } from 'react'
import { ArrivalsScreen } from '../screens/ArrivalsScreen'
import { ErrorState, LoadingState } from '../components/States'
import { repository } from '../data/repository'
import { useAsync } from '../hooks/useAsync'
import { useNow } from '../useNow'

export function ArrivalsPage() {
  const now = useNow()
  const load = useCallback(() => repository.listSubmissions(), [])
  const state = useAsync(load, [load])
  const [actionError, setActionError] = useState<string | null>(null)

  async function approve(id: string) {
    setActionError(null)
    try {
      await repository.approveSubmission(id)
      state.reload()
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  async function reject(id: string, note: string) {
    setActionError(null)
    try {
      await repository.rejectSubmission(id, note)
      state.reload()
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  if (state.loading) return <LoadingState label="Reading the tablet inbox…" />
  if (state.error || !state.data) {
    return <ErrorState message={state.error ?? 'No arrivals returned.'} onRetry={state.reload} />
  }

  return (
    <>
      {actionError ? <div className="inline-error">{actionError}</div> : null}
      <ArrivalsScreen
        now={now}
        onApprove={approve}
        onReject={reject}
        submissions={state.data}
      />
    </>
  )
}
