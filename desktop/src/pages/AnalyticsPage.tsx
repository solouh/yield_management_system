import { useCallback } from 'react'
import { AnalyticsScreen } from '../screens/AnalyticsScreen'
import { ErrorState, LoadingState } from '../components/States'
import { repository } from '../data/repository'
import { useAsync } from '../hooks/useAsync'

export function AnalyticsPage() {
  const load = useCallback(() => repository.loadAnalytics(), [])
  const state = useAsync(load, [load])

  if (state.loading) return <LoadingState label="Building the batch analytics…" />
  if (state.error || !state.data) {
    return <ErrorState message={state.error ?? 'No analytics returned.'} onRetry={state.reload} />
  }

  return <AnalyticsScreen data={state.data} />
}
