import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Mail, ShieldCheck } from 'lucide-react'

export function SignInScreen({ onDemoSignIn }: { onDemoSignIn: () => void }) {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('Magic links are not connected yet. Use the demo owner to look around.')
  }

  return (
    <main className="signin">
      <section className="signin__brand">
        <div className="brand-lockup">
          <span className="brand-mark brand-mark--logo" aria-hidden="true">
            <img alt="" src="/brand/badge.png" />
          </span>
          <span className="brand-lockup__text">
            <strong>YieldTrack</strong>
            <span>Owner</span>
          </span>
        </div>

        <div className="signin__pitch">
          <div className="signin__badges" aria-hidden="true">
            <span>🐖</span>
            <span>🐐</span>
            <span>✓</span>
          </div>
          <p className="eyebrow eyebrow--on-dark">Batch visibility</p>
          <h1>Follow your batch from drop-off to return.</h1>
          <p className="signin__lede">
            See the stage your animals are in, what happens next, and when your cuts are ready.
            No phone calls needed.
          </p>
        </div>

        <div className="signin__assurance">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>Private to your farm. Only your batches are shown.</span>
        </div>
      </section>

      <section className="signin__panel">
        <div className="signin__card">
          <p className="eyebrow">Owner sign in</p>
          <h2>Welcome back</h2>
          <p className="muted">Use the email address your slaughterhouse has on file.</p>

          <form className="signin__form" onSubmit={handleSubmit}>
            <label className="field">
              <span>Email address</span>
              <span className="field__control">
                <Mail size={18} aria-hidden="true" />
                <input
                  autoComplete="email"
                  inputMode="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@farm.com"
                  type="email"
                  value={email}
                />
              </span>
            </label>

            <button className="button button--primary" type="submit">
              Send sign-in link
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>

          {message ? (
            <p className="signin__message" role="status">
              {message}
            </p>
          ) : null}

          <div className="signin__divider">
            <span>Preview build</span>
          </div>

          <button className="button button--ghost" onClick={onDemoSignIn} type="button">
            Continue as demo owner
          </button>
          <p className="signin__fineprint">
            Demo data only. Nothing here is connected to a live database yet.
          </p>
        </div>
      </section>
    </main>
  )
}
