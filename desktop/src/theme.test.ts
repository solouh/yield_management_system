import { describe, expect, it, beforeEach } from 'vitest'
import { getStoredTheme, resolveTheme, storeTheme } from './theme'

describe('desktop theme', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('defaults to the automatic night-shift schedule', () => {
    expect(getStoredTheme()).toBe('auto')
  })

  it('remembers a manual choice', () => {
    storeTheme('light')
    expect(getStoredTheme()).toBe('light')
  })

  it('resolves automatic light and dark windows', () => {
    expect(resolveTheme('auto', new Date(2026, 11, 3, 12, 0, 0))).toBe('light')
    expect(resolveTheme('auto', new Date(2026, 11, 3, 20, 0, 0))).toBe('dark')
    expect(resolveTheme('auto', new Date(2026, 11, 3, 3, 0, 0))).toBe('dark')
  })

  it('keeps a manual choice over the schedule', () => {
    expect(resolveTheme('light', new Date(2026, 11, 3, 20, 0, 0))).toBe('light')
    expect(resolveTheme('dark', new Date(2026, 11, 3, 12, 0, 0))).toBe('dark')
  })
})
