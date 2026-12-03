import { useCallback, useState } from 'react'
import { ErrorState, LoadingState } from '../components/States'
import { repository } from '../data/repository'
import type { NewUserInput, UpdateUserInput } from '../data/types'
import { useAsync } from '../hooks/useAsync'
import { UsersScreen } from '../screens/UsersScreen'
import { useNow } from '../useNow'

export function UsersPage() {
  const now = useNow()
  const [busy, setBusy] = useState(false)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const load = useCallback(
    () => Promise.all([repository.listUsers(), repository.listAudit(25)]),
    [],
  )
  const state = useAsync(load, [load])

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true)
    setActionMessage(null)
    setActionError(null)
    try {
      await action()
      setActionMessage(message)
      state.reload()
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : String(reason))
      throw reason
    } finally {
      setBusy(false)
    }
  }

  if (state.loading) return <LoadingState label="Reading the local accounts…" />
  if (state.error || !state.data) {
    return <ErrorState message={state.error ?? 'No accounts returned.'} onRetry={state.reload} />
  }

  const [users, audit] = state.data

  return (
    <UsersScreen
      actionError={actionError}
      actionMessage={actionMessage}
      audit={audit}
      busy={busy}
      now={now}
      onCreate={(input: NewUserInput) =>
        run(() => repository.createUser(input), `${input.displayName} can now sign in.`)
      }
      onReset={(id, secret) =>
        run(() => repository.resetUserSecret(id, secret), 'Credential reset.')
      }
      onUpdate={(input: UpdateUserInput) =>
        run(() => repository.updateUser(input), `${input.displayName} updated.`)
      }
      users={users}
    />
  )
}
