import { useState } from 'react'
import { LogIn, ShieldCheck } from 'lucide-react'

export function LoginScreen({
  onLogin,
}: {
  onLogin: (username: string, password: string) => Promise<void>
}) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!username.trim() || !password) {
      setError('Enter your username and password.')
      return
    }
    setBusy(true)
    try {
      await onLogin(username.trim(), password)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <header className="auth-brand">
          <span className="brand-mark brand-mark--logo" aria-hidden="true">
            <img alt="" src="/brand/badge.png" />
          </span>
          <span className="brand-lockup__text">
            <strong>YieldTrack</strong>
            <span>Slaughterhouse</span>
          </span>
        </header>

        <main className="auth-card">
          <p className="eyebrow">Local sign in</p>
          <h1>Welcome back</h1>
          <p className="auth-intro">
            This admin PC keeps the accounts and the database. Nothing is sent to the internet.
          </p>

          <form className="auth-form" onSubmit={submit}>
            <label className="field">
              <span>Username</span>
              <input
                autoComplete="username"
                autoFocus
                onChange={(event) => setUsername(event.target.value)}
                placeholder="admin"
                value={username}
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                autoComplete="current-password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Your password"
                type="password"
                value={password}
              />
            </label>

            {error ? <div className="inline-error">{error}</div> : null}

            <button className="button button--primary auth-submit" disabled={busy} type="submit">
              <LogIn size={16} aria-hidden="true" />
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="auth-note">
            <ShieldCheck size={14} aria-hidden="true" />
            Offline account · admin-managed roles · local database only
          </p>
        </main>
      </div>
    </div>
  )
}
