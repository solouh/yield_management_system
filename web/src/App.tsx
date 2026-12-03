import { useMemo, useState, useSyncExternalStore } from 'react'
import { Route, Routes, useLocation, useParams } from 'react-router-dom'
import { BookingApp } from './booking/BookingApp'
import { LandingPage } from './landing/LandingPage'
import { AppShell } from './components/AppShell'
import { createDemoBatches, demoOperation, demoOwner } from './data/demo'
import type { PublicBatch } from './domain/types'
import { useNow } from './hooks/useNow'
import { AccountScreen } from './screens/AccountScreen'
import { BatchDetailScreen } from './screens/BatchDetailScreen'
import { BatchesScreen } from './screens/BatchesScreen'
import { NotFoundScreen } from './screens/NotFoundScreen'
import { SignInScreen } from './screens/SignInScreen'
import { OwnerEntryScreen } from './screens/OwnerEntryScreen'
import { isSignedIn, onSessionChange, signInDemo, signOut } from './auth/session'
import { useTheme } from './theme/useTheme'
import type { ThemePreference } from './theme/theme'

function BatchRoute({ batches, now }: { batches: PublicBatch[]; now: Date }) {
  const { batchId } = useParams()
  const batch = batches.find((item) => item.id === batchId)

  return batch ? <BatchDetailScreen batch={batch} now={now} /> : <NotFoundScreen />
}

function Workspace({
  themePreference,
  onThemeChange,
}: {
  themePreference: ThemePreference
  onThemeChange: (preference: ThemePreference) => void
}) {
  const now = useNow()
  const [anchor, setAnchor] = useState(() => new Date())
  const batches = useMemo(() => createDemoBatches(anchor), [anchor])

  return (
    <Routes>
      <Route
        path="/"
        element={
          <BatchesScreen
            batches={batches}
            now={now}
            onRefresh={() => setAnchor(new Date())}
            owner={demoOwner}
          />
        }
      />
      <Route path="/batch/:batchId" element={<BatchRoute batches={batches} now={now} />} />
      <Route
        path="/account"
        element={
          <AccountScreen
            onSignOut={signOut}
            onThemeChange={onThemeChange}
            operation={demoOperation}
            owner={demoOwner}
            themePreference={themePreference}
          />
        }
      />
      <Route path="*" element={<NotFoundScreen />} />
    </Routes>
  )
}

export default function App() {
  const location = useLocation()
  const signedIn = useSyncExternalStore(onSessionChange, isSignedIn, () => false)
  const { preference, resolved, setTheme } = useTheme()

  if (location.pathname === '/') {
    return <LandingPage />
  }

  if (location.pathname === '/book' || location.pathname.startsWith('/book/')) {
    return (
      <Routes>
        <Route path="/book/*" element={<BookingApp />} />
      </Routes>
    )
  }

  if (location.pathname === '/entry') {
    return <OwnerEntryScreen />
  }

  if (!signedIn) {
    return <SignInScreen onDemoSignIn={signInDemo} />
  }

  return (
    <AppShell
      onThemeChange={setTheme}
      owner={demoOwner}
      resolvedTheme={resolved}
    >
      <Workspace onThemeChange={setTheme} themePreference={preference} />
    </AppShell>
  )
}
