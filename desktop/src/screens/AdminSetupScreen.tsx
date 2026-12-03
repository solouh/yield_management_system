import { useState } from 'react'
import { ShieldCheck, UserPlus } from 'lucide-react'

export function AdminSetupScreen({
  onSetup,
}: {
  onSetup: (input: {
    displayName: string
    username: string
    password: string
  }) => Promise<void>
}) {
  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!displayName.trim() || !username.trim()) {
      setError('Enter a display name and username.')
      return
    }
    if (password.length < 8) {
      setError('The password must be at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }

    setBusy(true)
    try {
      await onSetup({ displayName: displayName.trim(), username: username.trim(), password })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-shell auth-shell--setup">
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
          <p className="eyebrow">First-time setup</p>
          <h1>Create the Admin account</h1>
          <p className="auth-intro">
            This is the first account on this PC. The Admin creates every other account and
            controls its role. Use a password you can remember — there is no cloud recovery yet.
          </p>

          <form className="auth-form" onSubmit={submit}>
            <label className="field">
              <span>Display name</span>
              <input
                autoFocus
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Owner or manager name"
                value={displayName}
              />
            </label>
            <label className="field">
              <span>Username</span>
              <input
                autoComplete="username"
                onChange={(event) => setUsername(event.target.value)}
                placeholder="admin"
                value={username}
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                autoComplete="new-password"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                type="password"
                value={password}
              />
            </label>
            <label className="field">
              <span>Confirm password</span>
              <input
                autoComplete="new-password"
                onChange={(event) => setConfirm(event.target.value)}
                placeholder="Repeat the password"
                type="password"
                value={confirm}
              />
            </label>

            {error ? <div className="inline-error">{error}</div> : null}

            <button className="button button--primary auth-submit" disabled={busy} type="submit">
              <UserPlus size={16} aria-hidden="true" />
              {busy ? 'Creating account…' : 'Create Admin account'}
            </button>
          </form>

          <p className="auth-note">
            <ShieldCheck size={14} aria-hidden="true" />
            Accounts stay on this machine. Only staff you create can sign in.
          </p>
        </main>
      </div>
    </div>
  )
}
