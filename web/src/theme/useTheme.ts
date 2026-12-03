import { useEffect, useState } from 'react'
import {
  applyTheme,
  getStoredTheme,
  resolveTheme,
  storeTheme,
  type ThemePreference,
} from './theme'

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(getStoredTheme)
  const [systemDark, setSystemDark] = useState(systemPrefersDark)
  const resolved = resolveTheme(preference, systemDark)

  useEffect(() => {
    if (!window.matchMedia) {
      return
    }

    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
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
