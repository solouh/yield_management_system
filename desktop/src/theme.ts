import { isDarkAt } from './domain/themeSchedule'

export type ThemePreference = 'auto' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

const THEME_KEY = 'yieldtrack.desktop.theme'
const THEME_COLORS: Record<ResolvedTheme, string> = {
  light: '#f6f7f7',
  dark: '#0f1115',
}

export function getStoredTheme(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_KEY)
    return value === 'light' || value === 'dark' || value === 'auto' ? value : 'auto'
  } catch {
    return 'auto'
  }
}

export function storeTheme(preference: ThemePreference): void {
  try {
    localStorage.setItem(THEME_KEY, preference)
  } catch {
    // Storage failures should not block the app.
  }
}

export function resolveTheme(preference: ThemePreference, now = new Date()): ResolvedTheme {
  if (preference === 'auto') {
    return isDarkAt(now) ? 'dark' : 'light'
  }

  return preference
}

export function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.dataset.theme = theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[theme])
}
