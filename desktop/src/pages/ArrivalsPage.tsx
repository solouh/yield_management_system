import { useCallback, useEffect, useState } from 'react'
import { ArrivalsScreen } from '../screens/ArrivalsScreen'
import { ErrorState, LoadingState } from '../components/States'
import { repository } from '../data/repository'
import type { CloudSubmission, UserRole } from '../data/types'
import { useAsync } from '../hooks/useAsync'
import { useNow } from '../useNow'

export function ArrivalsPage({ role }: { role: UserRole }) {
  const now = useNow()
  const load = useCallback(() => repository.listSubmissions(), [])
  const state = useAsync(load, [load])
  const [actionError, setActionError] = useState<string | null>(null)
  const [cloudSubmissions, setCloudSubmissions] = useState<CloudSubmission[]>([])
  const [cloudError, setCloudError] = useState<string | null>(null)
  const [cloudLoading, setCloudLoading] = useState(true)

  const refreshCloud = useCallback(async () => {
    try {
      setCloudSubmissions(await repository.listCloudSubmissions())
      setCloudError(null)
    } catch (reason) {
      setCloudSubmissions([])
      setCloudError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setCloudLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshCloud()
  }, [refreshCloud])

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

  async function applyCloud(id: string) {
    await repository.applyCloudSubmission(id)
    await refreshCloud()
    state.reload()
  }

  if (state.loading) return <LoadingState label="Reading the tablet inbox…" />
  if (state.error || !state.data) {
    return <ErrorState message={state.error ?? 'No arrivals returned.'} onRetry={state.reload} />
  }

  return (
    <>
      {actionError ? <div className="inline-error">{actionError}</div> : null}
      <ArrivalsScreen
        canReview={role === 'booking'}
        cloudError={cloudError}
        cloudLoading={cloudLoading}
        cloudSubmissions={cloudSubmissions}
        now={now}
        onApplyCloud={applyCloud}
        onApprove={approve}
        onRefreshCloud={refreshCloud}
        onReject={reject}
        submissions={state.data}
      />
    </>
  )
}
