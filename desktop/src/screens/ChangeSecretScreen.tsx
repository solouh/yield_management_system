import { useState } from 'react'
import { KeyRound, ShieldCheck } from 'lucide-react'

export function ChangeSecretScreen({
  displayName,
  onChange,
}: {
  displayName: string
  onChange: (newSecret: string) => Promise<void>
}) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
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
      await onChange(password)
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
          <p className="eyebrow">First sign in</p>
          <h1>Set your password</h1>
          <p className="auth-intro">
            {displayName}, choose a password only you know. The temporary password from the Admin
            will stop working.
          </p>

          <form className="auth-form" onSubmit={submit}>
            <label className="field">
              <span>New password</span>
              <input
                autoComplete="new-password"
                autoFocus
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
              <KeyRound size={16} aria-hidden="true" />
              {busy ? 'Saving…' : 'Save password'}
            </button>
          </form>

          <p className="auth-note">
            <ShieldCheck size={14} aria-hidden="true" />
            Stored as a one-way hash on this PC.
          </p>
        </main>
      </div>
    </div>
  )
}
