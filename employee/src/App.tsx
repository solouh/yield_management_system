import { useCallback, useEffect, useState } from 'react'
import { ArrivalScreen } from './ArrivalScreen'
import { PairingScreen } from './PairingScreen'
import { StageScreen } from './StageScreen'
import { TabletLoginScreen } from './TabletLoginScreen'
import {
  advanceFloorStage,
  loadEmployeeState,
  loadFloorStage,
  loginTablet,
  logoutTablet,
  pairTablet,
  refreshAccounts,
  retryPending,
  saveArrival,
  submissionStatus,
  unpairTablet,
} from './api'
import type {
  EmployeeState,
  FloorStage,
  SaveArrivalInput,
  SubmissionReceipt,
} from './types'
import { useTheme } from './useTheme'

export default function App() {
  useTheme()
  const [state, setState] = useState<EmployeeState | null>(null)
  const [stage, setStage] = useState<FloorStage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [stageMessage, setStageMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [submissionId, setSubmissionId] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null)

  const refreshStage = useCallback(async () => {
    try {
      setStage(await loadFloorStage())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    }
  }, [])

  const refresh = useCallback(async () => {
    try {
      const next = await loadEmployeeState()
      setState(next)
      setError(null)
      if (next.user) {
        await refreshStage()
      } else {
        setStage(null)
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    }
  }, [refreshStage])

  useEffect(() => {
    let active = true
    loadEmployeeState()
      .then((next) => {
        if (active) {
          setState(next)
          setError(null)
          if (next.user) {
            loadFloorStage()
              .then((floorStage) => {
                if (active) setStage(floorStage)
              })
              .catch(() => undefined)
          }
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : String(reason))
        }
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!state?.paired) return
    const timer = window.setInterval(() => {
      refresh().catch(() => undefined)
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [state?.paired, refresh])

  useEffect(() => {
    if (!submissionId || !state?.paired || receipt?.status === 1 || receipt?.status === 2) return
    const check = () => {
      submissionStatus(submissionId)
        .then(setReceipt)
        .catch(() => undefined)
    }
    check()
    const timer = window.setInterval(check, 10_000)
    return () => window.clearInterval(timer)
  }, [submissionId, state?.paired, receipt?.status])

  async function pair(serverUrl: string, code: string, fingerprint: string) {
    setBusy(true)
    try {
      const next = await pairTablet(serverUrl, code, fingerprint)
      setState(next)
      setError(null)
    } finally {
      setBusy(false)
    }
  }

  async function save(input: SaveArrivalInput) {
    setBusy(true)
    try {
      const result = await saveArrival(input)
      setState(result.state)
      setSubmissionId(result.submissionId)
      setReceipt(null)
    } finally {
      setBusy(false)
    }
  }

  async function login(userId: number, pin: string) {
    setBusy(true)
    try {
      const next = await loginTablet(userId, pin)
      setState(next)
      setError(null)
      setStageMessage(null)
      if (next.user) {
        try {
          setStage(await loadFloorStage())
        } catch {
          setStage(null)
        }
      }
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    setBusy(true)
    try {
      const next = await logoutTablet()
      setState(next)
      setSubmissionId(null)
      setReceipt(null)
      setStage(null)
      setStageMessage(null)
    } finally {
      setBusy(false)
    }
  }

  async function refreshAccountList() {
    setBusy(true)
    try {
      const next = await refreshAccounts()
      setState(next)
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  async function retry() {
    const id = submissionId ?? state?.pendingSubmissionId ?? null
    setBusy(true)
    try {
      const next = await retryPending()
      setState(next)
      if (id) {
        setSubmissionId(id)
        try {
          setReceipt(await submissionStatus(id))
        } catch {
          // Still offline; the tablet keeps the queued arrival.
        }
      }
    } finally {
      setBusy(false)
    }
  }

  async function unpair() {
    setBusy(true)
    try {
      const next = await unpairTablet()
      setState(next)
      setSubmissionId(null)
      setReceipt(null)
      setStage(null)
      setStageMessage(null)
    } finally {
      setBusy(false)
    }
  }

  async function advanceStage(batchId: number) {
    setBusy(true)
    setError(null)
    setStageMessage(null)
    try {
      const result = await advanceFloorStage(batchId)
      setStage(result.current)
      setStageMessage(result.message)
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  async function checkFloor() {
    await Promise.all([refresh(), refreshStage()])
  }

  if (!state) {
    return (
      <main className="floor-loading">
        <span className="brand-mark brand-mark--logo" aria-hidden="true">
          <img alt="" src="/brand/badge.png" />
        </span>
        {error ? (
          <>
            <p className="notice notice--error">{error}</p>
            <button className="button button--ghost" onClick={() => refresh()} type="button">
              Try again
            </button>
          </>
        ) : (
          <p>Opening the floor tablet…</p>
        )}
      </main>
    )
  }

  if (!state.paired) {
    return <PairingScreen deviceId={state.deviceId} error={error} onPair={pair} />
  }

  if (!state.user) {
    return (
      <TabletLoginScreen
        accounts={state.accounts}
        busy={busy}
        error={error}
        onLogin={login}
        onRefresh={refreshAccountList}
        onUnpair={unpair}
        stale={state.accountsStale}
      />
    )
  }

  if (stage || !state.current) {
    return (
      <StageScreen
        busy={busy}
        error={error}
        message={stageMessage}
        onAdvance={advanceStage}
        onLogout={logout}
        onRefresh={checkFloor}
        onUnpair={unpair}
        stage={stage}
        state={state}
        user={state.user}
      />
    )
  }

  return (
    <ArrivalScreen
      busy={busy}
      error={error}
      onLogout={logout}
      onReset={() => {
        setSubmissionId(null)
        setReceipt(null)
        refresh().catch(() => undefined)
      }}
      onRetry={retry}
      onSave={save}
      onUnpair={unpair}
      receipt={receipt}
      state={state}
      submissionId={submissionId ?? state.pendingSubmissionId}
      user={state.user}
    />
  )
}
