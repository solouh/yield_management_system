import { useCallback, useEffect, useState } from 'react'
import { SettingsScreen } from '../screens/SettingsScreen'
import { ErrorState, LoadingState } from '../components/States'
import { repository } from '../data/repository'
import type { SaveSupabaseInput } from '../data/types'
import { useAsync } from '../hooks/useAsync'
import { useNow } from '../useNow'

export function SettingsPage() {
  const now = useNow()
  const load = useCallback(() => repository.getSyncStatus(), [])
  const state = useAsync(load, [load])
  const loadCloud = useCallback(() => repository.getCloudStatus(), [])
  const cloud = useAsync(loadCloud, [loadCloud])
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setInterval(state.reload, 15_000)
    return () => window.clearInterval(timer)
  }, [state.reload])

  async function newCode() {
    setActionError(null)
    try {
      await repository.newPairingCode()
      state.reload()
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  async function revoke(id: string) {
    setActionError(null)
    try {
      await repository.revokeDevice(id)
      state.reload()
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  async function saveCloud(input: SaveSupabaseInput) {
    await repository.saveCloudConfig(input)
  }

  if (state.loading || cloud.loading) return <LoadingState label="Reading the sync settings…" />
  if (state.error || !state.data || cloud.error || !cloud.data) {
    return (
      <ErrorState
        message={state.error ?? cloud.error ?? 'No sync settings returned.'}
        onRetry={() => {
          state.reload()
          cloud.reload()
        }}
      />
    )
  }

  return (
    <>
      {actionError ? <div className="inline-error">{actionError}</div> : null}
      <SettingsScreen
        cloud={cloud.data}
        now={now}
        onNewCode={newCode}
        onRevoke={revoke}
        onSaveCloud={saveCloud}
        status={state.data}
      />
    </>
  )
}
