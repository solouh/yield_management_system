import { describe, expect, it, beforeEach, vi } from 'vitest'
import { isSignedIn, onSessionChange, signInDemo, signOut } from './session'

describe('demo session', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('starts signed out', () => {
    expect(isSignedIn()).toBe(false)
  })

  it('remember the demo owner across reloads', () => {
    signInDemo()
    expect(isSignedIn()).toBe(true)
  })

  it('clears the session on sign out', () => {
    signInDemo()
    signOut()
    expect(isSignedIn()).toBe(false)
  })

  it('subscribes listeners to session changes', () => {
    const listener = vi.fn()
    const unsubscribe = onSessionChange(listener)

    signInDemo()
    expect(listener).toHaveBeenCalled()

    unsubscribe()
    signOut()
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
