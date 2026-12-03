import { useCallback } from 'react'
import { DashboardScreen } from '../screens/DashboardScreen'
import { ErrorState, LoadingState } from '../components/States'
import { repository } from '../data/repository'
import { useAsync } from '../hooks/useAsync'
import { useNow } from '../useNow'

export function DashboardPage() {
  const now = useNow()
  const load = useCallback(() => repository.getDashboard(), [])
  const state = useAsync(load, [load])

  if (state.loading) return <LoadingState label="Reading the floor…" />
  if (state.error || !state.data) {
    return <ErrorState message={state.error ?? 'No dashboard data returned.'} onRetry={state.reload} />
  }

  return <DashboardScreen data={state.data} now={now} />
}
