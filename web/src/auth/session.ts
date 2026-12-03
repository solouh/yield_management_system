const SESSION_KEY = 'yieldtrack.owner.signed-in'
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function isSignedIn(): boolean {
  try {
    return localStorage.getItem(SESSION_KEY) === '1'
  } catch {
    return false
  }
}

export function signInDemo(): void {
  try {
    localStorage.setItem(SESSION_KEY, '1')
  } catch {
    // Storage can be unavailable in private browsing. The app still works this session.
  }
  emit()
}

export function signOut(): void {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    // Ignore storage failures.
  }
  emit()
}

export function onSessionChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
