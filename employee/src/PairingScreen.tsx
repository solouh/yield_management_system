import { useState } from 'react'
import { Camera, Link2, ShieldCheck } from 'lucide-react'
import { canScanQr, messageFromError, scanPairingCode } from './api'

export function PairingScreen({
  deviceId,
  onPair,
  error,
}: {
  deviceId: string
  onPair: (serverUrl: string, code: string, fingerprint: string) => Promise<void>
  error?: string | null
}) {
  const [serverUrl, setServerUrl] = useState('')
  const [code, setCode] = useState('')
  const [fingerprint, setFingerprint] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const canScan = canScanQr()

  async function pair() {
    setMessage(null)
    if (!serverUrl.trim().startsWith('https://')) {
      setMessage('The server address must start with https://')
      return
    }
    if (!/^\d{6}$/.test(code.trim())) {
      setMessage('Enter the six-digit pairing code.')
      return
    }
    if (fingerprint.trim().length !== 64) {
      setMessage('Paste the 64-character certificate fingerprint.')
      return
    }

    setBusy(true)
    try {
      await onPair(serverUrl.trim(), code.trim(), fingerprint.trim())
    } catch (reason) {
      setMessage(messageFromError(reason))
    } finally {
      setBusy(false)
    }
  }

  async function scanCode() {
    setMessage(null)
    setBusy(true)
    try {
      const payload = await scanPairingCode()
      setServerUrl(payload.url)
      setCode(payload.code)
      setFingerprint(payload.fingerprint)
      await onPair(payload.url, payload.code, payload.fingerprint)
    } catch (reason) {
      setMessage(messageFromError(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="pairing">
      <header className="pairing__hero">
        <div className="brand-lockup">
          <span className="brand-mark brand-mark--logo" aria-hidden="true">
            <img alt="" src="/brand/badge.png" />
          </span>
          <span className="brand-lockup__text">
            <strong>YieldTrack</strong>
            <span>Floor</span>
          </span>
        </div>
        <p className="eyebrow">Tablet setup</p>
        <h1>Connect this tablet to the admin PC.</h1>
        <p>
          Scan the pairing QR from the admin Settings screen, or enter the details by hand. The
          tablet only receives the current arrival batch.
        </p>
      </header>

      <section className="pairing__card">
        {canScan ? (
          <>
            <button
              className="button button--primary button--wide"
              disabled={busy}
              onClick={scanCode}
              type="button"
            >
              <Camera size={18} aria-hidden="true" />
              Scan admin QR
            </button>

            <div className="pairing__divider">
              <span>or enter details</span>
            </div>
          </>
        ) : null}

        <label className="field">
          <span>Server address</span>
          <input
            autoCapitalize="none"
            autoCorrect="off"
            onChange={(event) => setServerUrl(event.target.value)}
            placeholder="https://192.168.0.105:8787"
            type="url"
            value={serverUrl}
          />
        </label>

        <label className="field">
          <span>Pairing code</span>
          <input
            inputMode="numeric"
            maxLength={6}
            onChange={(event) => setCode(event.target.value)}
            placeholder="6 digits"
            value={code}
          />
        </label>

        <label className="field">
          <span>Certificate fingerprint</span>
          <textarea
            autoCapitalize="none"
            autoCorrect="off"
            onChange={(event) => setFingerprint(event.target.value)}
            placeholder="64 hex characters"
            rows={3}
            value={fingerprint}
          />
        </label>

        {message || error ? (
          <div className="notice notice--error">{message ?? error}</div>
        ) : null}

        <button className="button button--ghost button--wide" disabled={busy} onClick={pair} type="button">
          <Link2 size={17} aria-hidden="true" />
          {busy ? 'Connecting…' : 'Pair tablet'}
        </button>

        <p className="pairing__device">
          <ShieldCheck size={14} aria-hidden="true" />
          Device {deviceId.slice(0, 8)} · admin-only data stays on the PC
        </p>
      </section>
    </main>
  )
}
