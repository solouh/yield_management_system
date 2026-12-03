import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { signUp } from './api'
import { useBookingAuth } from './BookingContext'

export function BookingSignupScreen() {
  const { session, loading } = useBookingAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [needsConfirmation, setNeedsConfirmation] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!loading && session && !needsConfirmation) {
    return <Navigate replace to="/book/profile" />
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Use at least 8 characters for the password.')
      return
    }
    if (password !== confirm) {
      setError('The passwords do not match.')
      return
    }
    setBusy(true)
    try {
      const signedIn = await signUp(email.trim(), password)
      if (signedIn) {
        window.location.assign('/book/profile')
      } else {
        setNeedsConfirmation(true)
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  if (needsConfirmation) {
    return (
      <div className="booking-auth-shell">
        <section className="panel booking-auth">
          <p className="eyebrow">Check your email</p>
          <h1>Confirm your account</h1>
          <p className="muted">
            We sent a confirmation link to <strong>{email}</strong>. Open it, then sign in to
            complete your farm profile.
          </p>
          <Link className="button button--primary" to="/book/login">
            Go to sign in
          </Link>
        </section>
      </div>
    )
  }

  return (
    <div className="booking-auth-shell">
      <form className="panel booking-auth" onSubmit={submit}>
        <p className="eyebrow">Owner account</p>
        <h1>Create account</h1>
        <p className="muted">
          The account keeps your farm details and booking history. Bookings are binding once the
          slaughterhouse confirms the call.
        </p>

        {error ? <div className="inline-error">{error}</div> : null}

        <label className="field">
          <span>Email</span>
          <input
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            autoComplete="new-password"
            minLength={8}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
        </label>
        <label className="field">
          <span>Confirm password</span>
          <input
            autoComplete="new-password"
            minLength={8}
            onChange={(event) => setConfirm(event.target.value)}
            required
            type="password"
            value={confirm}
          />
        </label>

        <button className="button button--primary" disabled={busy} type="submit">
          {busy ? 'Creating account…' : 'Create owner account'}
        </button>
        <p className="muted">
          Already registered? <Link to="/book/login">Sign in</Link>
        </p>
      </form>
    </div>
  )
}
