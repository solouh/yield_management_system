import { useState } from 'react'
import { LogIn, RefreshCw, ShieldCheck, Unplug, UserRound } from 'lucide-react'
import type { TabletAccount } from './types'

export function TabletLoginScreen({
  accounts,
  stale,
  busy,
  error,
  onLogin,
  onRefresh,
  onUnpair,
}: {
  accounts: TabletAccount[]
  stale: boolean
  busy: boolean
  error?: string | null
  onLogin: (userId: number, pin: string) => Promise<void>
  onRefresh: () => Promise<void>
  onUnpair: () => void
}) {
  const [selectedId, setSelectedId] = useState(accounts[0]?.id ?? 0)
  const [pin, setPin] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const selected = accounts.find((account) => account.id === selectedId) ?? accounts[0]

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)
    if (!selected) {
      setMessage('Ask the Admin to create a Floor staff account first.')
      return
    }
    if (!/^\d{4,6}$/.test(pin)) {
      setMessage('Enter your 4 to 6 digit PIN.')
      return
    }
    try {
      await onLogin(selected.id, pin)
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : String(reason))
    }
  }

  return (
    <div className="floor-login">
      <header className="floor-login__topbar">
        <div className="brand-lockup">
          <span className="brand-mark brand-mark--logo" aria-hidden="true">
            <img alt="" src="/brand/badge.png" />
          </span>
          <span className="brand-lockup__text">
            <strong>YieldTrack</strong>
            <span>Floor</span>
          </span>
        </div>
        <button className="button button--ghost button--tiny" onClick={onUnpair} type="button">
          <Unplug size={13} aria-hidden="true" />
          Unpair
        </button>
      </header>

      <main className="floor-login__card">
        <p className="eyebrow">Arrival shift</p>
        <h1>Who is on the floor?</h1>
        <p className="muted floor-login__intro">
          Pick your name and enter your PIN. This works without the admin PC once the accounts are
          on the tablet.
        </p>

        {accounts.length > 0 ? (
          <>
            <div className="account-grid" aria-label="Floor accounts">
              {accounts.map((account) => (
                <button
                  aria-pressed={selected?.id === account.id}
                  className="account-card"
                  key={account.id}
                  onClick={() => {
                    setSelectedId(account.id)
                    setMessage(null)
                  }}
                  type="button"
                >
                  <span className="account-card__avatar" aria-hidden="true">
                    <UserRound size={17} />
                  </span>
                  <span className="account-card__body">
                    <strong>{account.displayName}</strong>
                    <span>{account.username}</span>
                  </span>
                </button>
              ))}
            </div>

            <form className="floor-login__form" onSubmit={submit}>
              <label className="field">
                <span>PIN for {selected?.displayName ?? 'staff'}</span>
                <input
                  autoComplete="off"
                  autoFocus
                  inputMode="numeric"
                  maxLength={6}
                  onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
                  placeholder="4–6 digits"
                  type="password"
                  value={pin}
                />
              </label>
              {message || error ? (
                <div className="notice notice--error">{message ?? error}</div>
              ) : null}
              {stale ? (
                <div className="notice notice--pending">
                  Accounts are older than 30 days. Connect to the shop Wi-Fi and refresh before
                  signing in.
                </div>
              ) : null}
              <button className="button button--primary button--wide" disabled={busy || stale} type="submit">
                <LogIn size={17} aria-hidden="true" />
                {busy ? 'Signing in…' : 'Start shift'}
              </button>
            </form>
          </>
        ) : (
          <div className="floor-login__empty">
            <p className="muted">
              No Floor staff accounts are on this tablet yet. Ask the Admin to create one, then
              refresh.
            </p>
          </div>
        )}

        <div className="floor-login__footer">
          <button className="button button--ghost" onClick={onRefresh} type="button">
            <RefreshCw size={14} aria-hidden="true" />
            Refresh accounts
          </button>
          <span>
            <ShieldCheck size={13} aria-hidden="true" />
            Accounts stay on the shop LAN
          </span>
        </div>
      </main>
    </div>
  )
}
