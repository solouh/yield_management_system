import { useEffect, useState } from 'react'
import {
  applyTheme,
  getStoredTheme,
  resolveTheme,
  storeTheme,
  type ThemePreference,
} from './theme'

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(getStoredTheme)
  const [now, setNow] = useState(() => new Date())
  const resolved = resolveTheme(preference, now)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    applyTheme(resolved)
  }, [resolved])

  function setTheme(next: ThemePreference) {
    storeTheme(next)
    setPreference(next)
  }

  return { preference, resolved, setTheme }
}
