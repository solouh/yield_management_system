import { CalendarDays, Check, ChevronRight, Download, PhoneCall, Truck, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BATCH_STAGES } from '../domain/stages'
import { useInstallPrompt } from '../booking/useInstallPrompt'
import { useForceLightTheme } from '../lib/useForceLightTheme'

const SAMPLE_COMPLETED = [0, 1, 2]
const SAMPLE_CURRENT = 3

export function LandingPage() {
  useForceLightTheme()
  const { canInstall, install } = useInstallPrompt()

  return (
    <div className="landing-page">
      <header className="landing-header">
        <Link className="brand-lockup" to="/">
          <span className="brand-mark brand-mark--logo" aria-hidden="true">
            <img alt="" src="/brand/badge.png" />
          </span>
          <span className="brand-lockup__text">
            <strong>YieldTrack</strong>
            <span>Owner booking</span>
          </span>
        </Link>

        <nav className="landing-nav" aria-label="Landing">
          <a href="#how">How it works</a>
          <a href="#track">Track a batch</a>
          <Link to="/book/login">Owner sign in</Link>
          <Link className="button button--primary button--small" to="/book">
            Book a pickup
          </Link>
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero__copy">
            <p className="eyebrow">Hillcrest Custom Meats</p>
            <h1>Book the pickup. Follow the batch. Know every stage.</h1>
            <p className="landing-lead">
              Reserve a slaughter slot, register your farm and contact details, and track your
              batch from pickup to return. Two batches per day, confirmed by a call from the
              slaughterhouse.
            </p>
            <div className="landing-actions">
              <Link className="button button--primary" to="/book/signup">
                Create owner account
              </Link>
              <Link className="button button--ghost" to="/book/login">
                Track my batch
              </Link>
            </div>
            <div className="landing-trust">
              <span>2 bookings per day</span>
              <span>06:00 and 13:00 slots</span>
              <span>Live stage updates</span>
            </div>
          </div>

          <aside className="landing-preview" aria-label="Sample batch stage">
            <div className="landing-preview__head">
              <div>
                <p className="eyebrow">Sample batch</p>
                <strong>B-2026-0008</strong>
              </div>
              <span className="landing-preview__pill">In progress</span>
            </div>
            <ol className="landing-preview__stages">
              {BATCH_STAGES.slice(0, 6).map((stage) => {
                const done = SAMPLE_COMPLETED.includes(stage.id)
                const current = stage.id === SAMPLE_CURRENT
                return (
                  <li
                    className={`landing-preview__stage ${
                      done ? 'is-done' : current ? 'is-current' : ''
                    }`}
                    key={stage.id}
                  >
                    <span>
                      {done ? <Check size={12} aria-hidden="true" /> : stage.id + 1}
                    </span>
                    {stage.label}
                  </li>
                )
              })}
            </ol>
            <p className="landing-preview__foot">Owners see the live stage after signing in.</p>
          </aside>
        </section>

        <section className="landing-section" id="how">
          <p className="eyebrow">How it works</p>
          <h2>Four steps from booking to pickup</h2>
          <div className="landing-steps">
            <article>
              <span className="landing-step-number">01</span>
              <UserRound size={20} aria-hidden="true" />
              <h3>Create your profile</h3>
              <p>Farm name, contact person, phone, email, pickup address and a map pin.</p>
            </article>
            <article>
              <span className="landing-step-number">02</span>
              <CalendarDays size={20} aria-hidden="true" />
              <h3>Pick a slot</h3>
              <p>Choose an open day and one of the two 7-hour pickup windows.</p>
            </article>
            <article>
              <span className="landing-step-number">03</span>
              <PhoneCall size={20} aria-hidden="true" />
              <h3>Wait for the call</h3>
              <p>The slaughterhouse calls to confirm the head count and pickup details.</p>
            </article>
            <article>
              <span className="landing-step-number">04</span>
              <Truck size={20} aria-hidden="true" />
              <h3>Track and rebook</h3>
              <p>Follow the nine stages, then book the next batch from your account.</p>
            </article>
          </div>
        </section>

        <section className="landing-section landing-track" id="track">
          <div className="landing-track__copy">
            <p className="eyebrow">Batch tracking</p>
            <h2>See exactly where your batch is.</h2>
            <p>
              After confirmation, your booking shows the batch number and its live stage — pickup,
              arrival, slaughter, hanging, cutting, frozen and returned. No phone calls to ask where
              the truck is.
            </p>
            <Link className="button button--primary" to="/book/login">
              Sign in to track
            </Link>
          </div>
          <ol className="landing-stage-list">
            {BATCH_STAGES.map((stage, index) => (
              <li key={stage.id}>
                <span>{index + 1}</span>
                {stage.label}
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-section landing-cta">
          <div>
            <p className="eyebrow">Owner app</p>
            <h2>Book from the farm, track from the phone.</h2>
            <p>
              The owner app installs from the browser. Your account keeps the farm profile, bookings
              and stage history together.
            </p>
          </div>
          <div className="landing-cta__actions">
            <Link className="button button--primary" to="/book/signup">
              Book a pickup
            </Link>
            {canInstall ? (
              <button className="button button--ghost" onClick={install} type="button">
                <Download size={15} aria-hidden="true" />
                Install the app
              </button>
            ) : null}
            <Link className="landing-text-link" to="/book/login">
              Already booked? Sign in <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="brand-lockup">
          <span className="brand-mark brand-mark--logo" aria-hidden="true">
            <img alt="" src="/brand/badge.png" />
          </span>
          <span className="brand-lockup__text">
            <strong>YieldTrack</strong>
            <span>Hillcrest Custom Meats</span>
          </span>
        </div>
        <p className="muted">
          Bookings are confirmed by phone. Cancellations and moves are requests until the
          slaughterhouse approves them.
        </p>
      </footer>
    </div>
  )
}
