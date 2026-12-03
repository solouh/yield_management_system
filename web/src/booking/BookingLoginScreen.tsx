import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { signIn } from './api'
import { useBookingAuth } from './BookingContext'

export function BookingLoginScreen() {
  const { session, loading } = useBookingAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!loading && session) {
    return <Navigate replace to="/book" />
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email.trim(), password)
      navigate('/book', { replace: true })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="booking-auth-shell">
      <form className="panel booking-auth" onSubmit={submit}>
        <p className="eyebrow">Owner account</p>
        <h1>Sign in</h1>
        <p className="muted">Use the email and password you registered with.</p>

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
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
        </label>

        <button className="button button--primary" disabled={busy} type="submit">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="muted">
          New owner? <Link to="/book/signup">Create an account</Link>
        </p>
      </form>
    </div>
  )
}
