import { useCallback, useState } from 'react'
import { DashboardScreen } from '../screens/DashboardScreen'
import { ErrorState, LoadingState } from '../components/States'
import { repository } from '../data/repository'
import { useAsync } from '../hooks/useAsync'
import { useNow } from '../useNow'

export function DashboardPage() {
  const now = useNow()
  const load = useCallback(() => repository.getDashboard(), [])
  const state = useAsync(load, [load])
  const [busy, setBusy] = useState(false)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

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

  if (state.loading) return <LoadingState label="Reading the floor…" />
  if (state.error || !state.data) {
    return <ErrorState message={state.error ?? 'No dashboard data returned.'} onRetry={state.reload} />
  }

  return (
    <DashboardScreen
      actionError={actionError}
      actionMessage={actionMessage}
      busy={busy}
      data={state.data}
      now={now}
      onAdvanceStage={(id) => run(() => repository.advanceBatch(id))}
      onStartBatch={(id) => run(() => repository.startBatch(id))}
    />
  )
}
