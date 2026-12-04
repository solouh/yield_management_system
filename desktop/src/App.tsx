import { useEffect, useState } from 'react'
import { CalendarClock, Users } from 'lucide-react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { ErrorState, LoadingState } from './components/States'
import type { AuthStatus } from './data/types'
import { repository } from './data/repository'
import { BatchDetailPage } from './pages/BatchDetailPage'
import { BatchesPage } from './pages/BatchesPage'
import { BookingsPage } from './pages/BookingsPage'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { DashboardPage } from './pages/DashboardPage'
import { ArrivalsPage } from './pages/ArrivalsPage'
import { ActivityPage } from './pages/ActivityPage'
import { SettingsPage } from './pages/SettingsPage'
import { UsersPage } from './pages/UsersPage'
import { AdminSetupScreen } from './screens/AdminSetupScreen'
import { ChangeSecretScreen } from './screens/ChangeSecretScreen'
import { LoginScreen } from './screens/LoginScreen'
import { PlaceholderScreen } from './screens/PlaceholderScreen'
import { RestrictedScreen } from './screens/RestrictedScreen'
import { useTheme } from './useTheme'

export default function App() {
  const { resolved, setTheme } = useTheme()
  const [auth, setAuth] = useState<AuthStatus | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)
  const [authVersion, setAuthVersion] = useState(0)

  useEffect(() => {
    let active = true
    repository
      .authStatus()
      .then((next) => {
        if (active) {
          setAuth(next)
          setAuthError(null)
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setAuthError(reason instanceof Error ? reason.message : String(reason))
        }
      })
    return () => {
      active = false
    }
  }, [authVersion])

  async function login(username: string, password: string) {
    const next = await repository.login({ username, password })
    setAuth(next)
  }

  async function setupAdmin(input: {
    displayName: string
    username: string
    password: string
  }) {
    const next = await repository.setupAdmin(input)
    setAuth(next)
  }

  async function logout() {
    try {
      const next = await repository.logout()
      setAuth(next)
    } catch {
      setAuth({ needsSetup: false, user: null })
    }
  }

  async function changeSecret(newSecret: string) {
    const next = await repository.changeSecret(newSecret)
    setAuth(next)
  }

  if (authError) {
    return (
      <div className="auth-page">
        <div className="auth-shell">
          <div className="auth-card">
            <ErrorState
              message={authError}
              onRetry={() => {
                setAuthError(null)
                setAuthVersion((version) => version + 1)
              }}
            />
          </div>
        </div>
      </div>
    )
  }

  if (!auth) {
    return (
      <div className="auth-page">
        <div className="auth-shell">
          <div className="auth-card">
            <LoadingState label="Opening local accounts…" />
          </div>
        </div>
      </div>
    )
  }

  if (auth.needsSetup) {
    return <AdminSetupScreen onSetup={setupAdmin} />
  }

  if (!auth.user) {
    return <LoginScreen onLogin={login} />
  }

  const user = auth.user
  const isAdmin = user.role === 'admin'
  const isOps = user.role === 'admin' || user.role === 'supervisor'
  const isBooking = user.role === 'admin' || user.role === 'booking'

  if (user.mustChangeSecret) {
    return <ChangeSecretScreen displayName={user.displayName} onChange={changeSecret} />
  }

  return (
    <AppShell
      isPreview={repository.isPreview}
      onLogout={logout}
      onThemeChange={setTheme}
      resolvedTheme={resolved}
      session={user}
    >
      <Routes>
        <Route
          element={isOps ? <DashboardPage /> : <Navigate replace to="/bookings" />}
          path="/"
        />
        <Route
          element={
            isOps || isBooking ? <BatchesPage role={user.role} /> : <RestrictedScreen />
          }
          path="/batches"
        />
        <Route
          element={
            isOps || isBooking ? <BatchDetailPage role={user.role} /> : <RestrictedScreen />
          }
          path="/batches/:batchId"
        />
        <Route
          element={isOps || isBooking ? <ArrivalsPage role={user.role} /> : <RestrictedScreen />}
          path="/arrivals"
        />
        <Route
          element={isBooking ? <BookingsPage role={user.role} /> : <RestrictedScreen />}
          path="/bookings"
        />
        <Route
          element={
            isOps ? (
              <PlaceholderScreen
                description="Producer registry, contact details and complete batch history."
                eyebrow="Producer book"
                icon={Users}
                next={['Owner list and search', 'Add and edit owner', 'Per-owner batch history']}
                title="Owners"
              />
            ) : (
              <RestrictedScreen />
            )
          }
          path="/owners"
        />
        <Route
          element={isOps ? <AnalyticsPage /> : <RestrictedScreen />}
          path="/analytics"
        />
        <Route element={isAdmin ? <UsersPage /> : <RestrictedScreen />} path="/users" />
        <Route element={isAdmin ? <ActivityPage /> : <RestrictedScreen />} path="/activity" />
        <Route element={isAdmin ? <SettingsPage /> : <RestrictedScreen />} path="/settings" />
        <Route
          element={
            <PlaceholderScreen
              description="This batch could not be found in the local database."
              eyebrow="Not found"
              icon={CalendarClock}
              next={['Go back to the batch book']}
              title="Batch not found"
            />
          }
          path="*"
        />
      </Routes>
    </AppShell>
  )
}
