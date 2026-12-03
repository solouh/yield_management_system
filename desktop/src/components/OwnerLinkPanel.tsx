import { useState } from 'react'
import { Check, Copy, Link2 } from 'lucide-react'
import type { OwnerLinkInfo } from '../data/types'
import { formatDateTime } from '../domain/time'

export function OwnerLinkPanel({
  batchNumber,
  link,
  busy,
  onCreate,
}: {
  batchNumber: string
  link: OwnerLinkInfo | null
  busy: boolean
  onCreate: () => Promise<void>
}) {
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function copy() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link.url)
      setCopied(true)
      setError(null)
    } catch {
      setError('Could not copy automatically. Select the address and copy it.')
    }
  }

  async function create() {
    setError(null)
    setCopied(false)
    try {
      await onCreate()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  return (
    <section className="panel owner-link-panel">
      <div className="panel__heading">
        <h2>
          <Link2 size={15} aria-hidden="true" />
          Owner link
        </h2>
        <span className="muted">One batch · expires in 7 days</span>
      </div>

      <p className="muted">
        Send this link to the owner. They enter each tag and live weight without signing in. Creating
        a new link replaces the previous one for {batchNumber}.
      </p>

      {error ? <div className="inline-error">{error}</div> : null}

      {link ? (
        <>
          <div className="owner-link-value">
            <input aria-label="Owner link" readOnly value={link.url} />
            <button className="button button--ghost" onClick={copy} type="button">
              {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <p className="muted">
            Expires {formatDateTime(link.expiresAt)}. The list locks after you receive it in Arrivals.
          </p>
        </>
      ) : (
        <div className="sync-actions">
          <button className="button button--primary" disabled={busy} onClick={create} type="button">
            <Link2 size={15} aria-hidden="true" />
            {busy ? 'Creating…' : 'Create owner link'}
          </button>
        </div>
      )}
    </section>
  )
}
