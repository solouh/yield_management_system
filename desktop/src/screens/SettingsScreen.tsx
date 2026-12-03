import { useState } from 'react'
import { Cloud, KeyRound, Laptop, ShieldCheck, Wifi } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { PageHeader } from '../components/PageHeader'
import type { SaveSupabaseInput, SupabaseStatus, SyncStatus } from '../data/types'
import { relativeTime } from '../domain/time'

function minutesLeft(expiresAt: number, now: Date): number {
  return Math.max(0, Math.ceil((expiresAt * 1000 - now.getTime()) / 60_000))
}

export function SettingsScreen({
  status,
  cloud,
  now,
  onNewCode,
  onRevoke,
  onSaveCloud,
}: {
  status: SyncStatus
  cloud: SupabaseStatus
  now: Date
  onNewCode: () => Promise<void> | void
  onRevoke: (id: string) => Promise<void> | void
  onSaveCloud: (input: SaveSupabaseInput) => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [revoking, setRevoking] = useState<string | null>(null)
  const [cloudUrl, setCloudUrl] = useState(cloud.url)
  const [cloudSecret, setCloudSecret] = useState('')
  const [cloudOwnerApp, setCloudOwnerApp] = useState(cloud.ownerAppUrl)
  const [cloudBusy, setCloudBusy] = useState(false)
  const [cloudError, setCloudError] = useState<string | null>(null)
  const [cloudMessage, setCloudMessage] = useState<string | null>(null)
  const [configured, setConfigured] = useState(cloud.configured)

  async function saveCloud() {
    setCloudBusy(true)
    setCloudError(null)
    setCloudMessage(null)
    try {
      await onSaveCloud({
        url: cloudUrl,
        secretKey: cloudSecret,
        ownerAppUrl: cloudOwnerApp,
      })
      setCloudSecret('')
      setConfigured(true)
      setCloudMessage('Connected. Owner links can be created and received now.')
    } catch (reason) {
      setCloudError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setCloudBusy(false)
    }
  }

  const payload = JSON.stringify({
    v: 1,
    url: status.url,
    code: status.pairingCode,
    fingerprint: status.fingerprint,
  })

  async function newCode() {
    setBusy(true)
    try {
      await onNewCode()
    } finally {
      setBusy(false)
    }
  }

  async function revoke(id: string) {
    setRevoking(id)
    try {
      await onRevoke(id)
    } finally {
      setRevoking(null)
    }
  }

  return (
    <div className="page">
      <PageHeader
        description="Admin-only settings. Employee tablets can only capture arrivals."
        eyebrow="Workspace"
        title="Settings"
        actions={
          <span className={`status-pill status-pill--${status.running ? 'success' : 'danger'}`}>
            <span className="status-pill__dot" aria-hidden="true" />
            {status.running ? 'Sync running' : 'Sync offline'}
          </span>
        }
      />

      {status.error ? <div className="inline-error">{status.error}</div> : null}

      <div className="settings-grid">
        <section className="panel sync-panel">
          <div className="panel__heading">
            <h2>
              <Wifi size={15} aria-hidden="true" /> Tablet sync
            </h2>
            <span className="muted">Admin PC is the hub</span>
          </div>

          <div className="sync-endpoint">
            <span className="sync-endpoint__label">Server</span>
            <code>{status.url || 'Not running'}</code>
            <span className="muted">
              Pair only staff tablets. The employee API never exposes analytics, owners or the
              batch book.
            </span>
          </div>

          <div className="pairing-box">
            <div className="pairing-code">
              <span>Pairing code</span>
              <strong>{status.pairingCode || '—'}</strong>
              <small>
                {status.pairingCode
                  ? `Expires in ${minutesLeft(status.expiresAt, now)} min`
                  : 'Start the sync server first'}
              </small>
            </div>
            <div className="pairing-qr" aria-label="Tablet pairing QR code">
              <QRCodeSVG
                bgColor="#ffffff"
                fgColor="#171b19"
                level="M"
                size={156}
                value={payload}
              />
            </div>
          </div>

          <div className="sync-fingerprint">
            <ShieldCheck size={14} aria-hidden="true" />
            <span>
              Certificate fingerprint <code>{status.fingerprint.slice(0, 24)}…</code>
            </span>
          </div>

          <div className="sync-actions">
            <button className="button button--primary" disabled={busy} onClick={newCode} type="button">
              <KeyRound size={15} aria-hidden="true" />
              New pairing code
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel__heading">
            <h2>
              <Cloud size={15} aria-hidden="true" />
              Owner cloud
            </h2>
            <span className={`status-pill status-pill--${configured ? 'success' : 'neutral'}`}>
              <span className="status-pill__dot" aria-hidden="true" />
              {configured ? 'Connected' : 'Not set up'}
            </span>
          </div>

          <p className="muted">
            The owner app sends tag and live-weight lists through Supabase. The local database stays
            the source of truth.
          </p>

          {cloudError ? <div className="inline-error">{cloudError}</div> : null}
          {cloudMessage ? <div className="inline-success">{cloudMessage}</div> : null}

          <div className="settings-fields">
            <label className="field">
              <span>Project URL</span>
              <input
                onChange={(event) => setCloudUrl(event.target.value)}
                placeholder="https://your-project.supabase.co"
                value={cloudUrl}
              />
            </label>
            <label className="field">
              <span>Secret key {configured ? '(leave blank to keep the saved key)' : ''}</span>
              <input
                autoComplete="off"
                onChange={(event) => setCloudSecret(event.target.value)}
                placeholder={configured ? 'Saved locally' : 'sb_secret_…'}
                type="password"
                value={cloudSecret}
              />
            </label>
            <label className="field">
              <span>Owner app address</span>
              <input
                onChange={(event) => setCloudOwnerApp(event.target.value)}
                placeholder="https://owners.yieldtrack.app"
                value={cloudOwnerApp}
              />
            </label>
          </div>

          <div className="sync-actions">
            <button
              className="button button--primary"
              disabled={cloudBusy}
              onClick={saveCloud}
              type="button"
            >
              <ShieldCheck size={15} aria-hidden="true" />
              {cloudBusy ? 'Testing…' : 'Save & test connection'}
            </button>
          </div>
          <p className="muted">
            The secret key is stored only on this PC, in the YieldTrack settings folder.
          </p>
        </section>

        <section className="panel">
          <div className="panel__heading">
            <h2>Paired tablets</h2>
            <span className="muted">{status.devices.length} devices</span>
          </div>

          {status.devices.length === 0 ? (
            <p className="muted">No tablet has been paired yet.</p>
          ) : (
            <div className="device-list">
              {status.devices.map((device) => (
                <div className="device-row" key={device.id}>
                  <span className="device-icon" aria-hidden="true">
                    <Laptop size={16} />
                  </span>
                  <div className="device-body">
                    <strong>{device.name}</strong>
                    <span className="muted">
                      {device.id} · {device.role}
                    </span>
                    <span className="muted">
                      Paired {relativeTime(device.pairedAt, now)}
                      {device.lastSeenAt ? ` · last seen ${relativeTime(device.lastSeenAt, now)}` : ''}
                    </span>
                  </div>
                  {device.revokedAt ? (
                    <span className="pill pill--soft">Revoked</span>
                  ) : (
                    <button
                      className="button button--danger-ghost"
                      disabled={revoking === device.id}
                      onClick={() => revoke(device.id)}
                      type="button"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel__heading">
            <h2>Appearance & operation</h2>
            <span className="muted">Next slice</span>
          </div>
          <p className="muted">
            Theme schedule, operation name, weight unit, animal kinds, cut templates, shelf life
            and backups move here next.
          </p>
        </section>
      </div>
    </div>
  )
}
