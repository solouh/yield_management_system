import { beforeEach, describe, expect, it } from 'vitest'
import { getStoredTheme, resolveTheme, storeTheme } from './theme'

describe('theme preference', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('follows the system by default', () => {
    expect(getStoredTheme()).toBe('system')
  })

  it('remembers a manual choice', () => {
    storeTheme('light')
    expect(getStoredTheme()).toBe('light')
  })

  it('resolves the system preference', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('keeps a manual choice over the system', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})
