import { useState } from 'react'
import { KeyRound, ShieldCheck, UserPlus, UserRound, X } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import type { AuditRow, NewUserInput, UpdateUserInput, UserRow, UserRole } from '../data/types'
import { relativeTime } from '../domain/time'

const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Admin',
  supervisor: 'Supervisor',
  booking: 'Booking officer',
  floor: 'Floor staff',
}

function credentialLabel(role: UserRole): string {
  return role === 'floor' ? 'Tablet PIN (4–6 digits)' : 'Password (8+ characters)'
}

function UserDialog({
  user,
  onClose,
  onSave,
}: {
  user: UserRow | null
  onClose: () => void
  onSave: (input: NewUserInput | UpdateUserInput) => Promise<void>
}) {
  const editing = user !== null
  const [displayName, setDisplayName] = useState(user?.displayName ?? '')
  const [username, setUsername] = useState(user?.username ?? '')
  const [role, setRole] = useState<UserRole>(user?.role ?? 'supervisor')
  const [secret, setSecret] = useState('')
  const [active, setActive] = useState(user?.isActive ?? true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!displayName.trim() || (!editing && !username.trim())) {
      setError('Enter a display name and username.')
      return
    }
    if (!editing && !secret) {
      setError('Set the first password or PIN.')
      return
    }
    if (secret && role === 'floor' && !/^\d{4,6}$/.test(secret)) {
      setError('The tablet PIN must be 4 to 6 digits.')
      return
    }
    if (secret && role !== 'floor' && secret.length < 8) {
      setError('The password must be at least 8 characters.')
      return
    }

    setBusy(true)
    try {
      if (user) {
        await onSave({
          id: user.id,
          displayName: displayName.trim(),
          role,
          isActive: active,
          newSecret: secret.trim() || null,
        })
      } else {
        await onSave({
          username: username.trim(),
          displayName: displayName.trim(),
          role,
          secret,
        })
      }
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <form
        aria-label={editing ? 'Edit account' : 'Add account'}
        aria-modal="true"
        className="dialog"
        noValidate
        onSubmit={submit}
        role="dialog"
      >
        <div className="dialog__header">
          <div>
            <p className="eyebrow">Local accounts</p>
            <h2>{editing ? 'Edit account' : 'Add account'}</h2>
          </div>
          <button aria-label="Close" className="icon-button" onClick={onClose} type="button">
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="dialog__grid">
          <label className="field">
            <span>Display name</span>
            <input
              autoFocus
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="Maria Santos"
              value={displayName}
            />
          </label>
          <label className="field">
            <span>Username</span>
            <input
              autoComplete="off"
              disabled={editing}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="maria"
              value={username}
            />
          </label>
          <label className="field">
            <span>Role</span>
            <select onChange={(event) => setRole(event.target.value as UserRole)} value={role}>
              <option value="admin">Admin</option>
              <option value="supervisor">Supervisor</option>
              <option value="booking">Booking officer</option>
              <option value="floor">Floor staff</option>
            </select>
          </label>
          <label className="field">
            <span>{editing ? 'New password / PIN (optional)' : credentialLabel(role)}</span>
            <input
              autoComplete="new-password"
              inputMode={role === 'floor' ? 'numeric' : undefined}
              onChange={(event) => setSecret(event.target.value)}
              placeholder={role === 'floor' ? '4–6 digits' : 'At least 8 characters'}
              type={role === 'floor' ? 'text' : 'password'}
              value={secret}
            />
          </label>
          {editing ? (
            <label className="field field--check">
              <input
                checked={active}
                onChange={(event) => setActive(event.target.checked)}
                type="checkbox"
              />
              <span>Account is active</span>
            </label>
          ) : null}
        </div>

        <p className="dialog-note">
          <ShieldCheck size={14} aria-hidden="true" />
          Admin and Supervisor accounts sign in on this PC. Floor staff sign in on the tablet with
          their PIN.
        </p>

        {error ? <div className="inline-error">{error}</div> : null}

        <div className="dialog__actions">
          <button className="button button--ghost" onClick={onClose} type="button">
            Cancel
          </button>
          <button className="button button--primary" disabled={busy} type="submit">
            {busy ? 'Saving…' : editing ? 'Save account' : 'Add account'}
          </button>
        </div>
      </form>
    </div>
  )
}

function SecretDialog({
  user,
  onClose,
  onSave,
}: {
  user: UserRow
  onClose: () => void
  onSave: (secret: string) => Promise<void>
}) {
  const [secret, setSecret] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (user.role === 'floor' && !/^\d{4,6}$/.test(secret)) {
      setError('The tablet PIN must be 4 to 6 digits.')
      return
    }
    if (user.role !== 'floor' && secret.length < 8) {
      setError('The password must be at least 8 characters.')
      return
    }
    setBusy(true)
    try {
      await onSave(secret)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <form
        aria-label="Reset credential"
        aria-modal="true"
        className="dialog dialog--narrow"
        onSubmit={submit}
        role="dialog"
      >
        <div className="dialog__header">
          <div>
            <p className="eyebrow">Reset credential</p>
            <h2>{user.displayName}</h2>
          </div>
          <button aria-label="Close" className="icon-button" onClick={onClose} type="button">
            <X size={17} aria-hidden="true" />
          </button>
        </div>
        <label className="field">
          <span>{credentialLabel(user.role)}</span>
          <input
            autoFocus
            inputMode={user.role === 'floor' ? 'numeric' : undefined}
            onChange={(event) => setSecret(event.target.value)}
            placeholder={user.role === 'floor' ? '4–6 digits' : 'At least 8 characters'}
            type={user.role === 'floor' ? 'text' : 'password'}
            value={secret}
          />
        </label>
        {error ? <div className="inline-error">{error}</div> : null}
        <div className="dialog__actions">
          <button className="button button--ghost" onClick={onClose} type="button">
            Cancel
          </button>
          <button className="button button--primary" disabled={busy} type="submit">
            {busy ? 'Saving…' : 'Reset credential'}
          </button>
        </div>
      </form>
    </div>
  )
}

function auditLabel(action: string): string {
  return action
    .replace('auth.', '')
    .replace('user.', '')
    .replaceAll('_', ' ')
    .replace(/^\w/, (character) => character.toUpperCase())
}

export function UsersScreen({
  users,
  audit,
  now,
  busy,
  actionMessage,
  actionError,
  onCreate,
  onUpdate,
  onReset,
}: {
  users: UserRow[]
  audit: AuditRow[]
  now: Date
  busy: boolean
  actionMessage?: string | null
  actionError?: string | null
  onCreate: (input: NewUserInput) => Promise<void>
  onUpdate: (input: UpdateUserInput) => Promise<void>
  onReset: (id: number, secret: string) => Promise<void>
}) {
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<UserRow | null>(null)
  const [resetting, setResetting] = useState<UserRow | null>(null)

  return (
    <div className="page">
      <PageHeader
        description="Admin-managed accounts for this PC and the arrival tablets."
        eyebrow="Access control"
        title="Users & roles"
        actions={
          <button className="button button--primary" onClick={() => setAdding(true)} type="button">
            <UserPlus size={16} aria-hidden="true" />
            Add account
          </button>
        }
      />

      {actionMessage ? <div className="inline-success">{actionMessage}</div> : null}
      {actionError ? <div className="inline-error">{actionError}</div> : null}

      <section className="panel">
        <div className="panel__heading">
          <h2>Accounts</h2>
          <span className="muted">{users.length} on this machine</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last sign in</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td className="row-link--strong">{user.displayName}</td>
                  <td>{user.username}</td>
                  <td>
                    <span className={`role-badge role-badge--${user.role}`}>
                      <UserRound size={12} aria-hidden="true" />
                      {ROLE_LABEL[user.role]}
                    </span>
                  </td>
                  <td>
                    <span className={`status-pill status-pill--${user.isActive ? 'success' : 'danger'}`}>
                      <span className="status-pill__dot" aria-hidden="true" />
                      {user.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="muted">
                    {user.lastLoginAt ? relativeTime(user.lastLoginAt, now) : 'Never'}
                  </td>
                  <td>
                    <div className="user-actions">
                      <button
                        className="button button--ghost button--small"
                        onClick={() => setEditing(user)}
                        type="button"
                      >
                        Edit
                      </button>
                      <button
                        className="button button--ghost button--small"
                        onClick={() => setResetting(user)}
                        type="button"
                      >
                        <KeyRound size={13} aria-hidden="true" />
                        Reset
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="table-footnote">
          Admins manage accounts and settings. Booking officers confirm owner bookings. Supervisors
          run the floor. Floor staff sign in on the arrival tablet with a PIN.
        </p>
      </section>

      <section className="panel">
        <div className="panel__heading">
          <h2>Recent activity</h2>
          <span className="muted">Latest {audit.length} events</span>
        </div>
        {audit.length > 0 ? (
          <ul className="audit-list">
            {audit.map((entry) => (
              <li key={entry.id}>
                <span className="audit-dot" aria-hidden="true" />
                <span className="audit-copy">
                  <strong>{auditLabel(entry.action)}</strong>
                  <span className="muted">
                    {entry.username ?? 'Unknown account'} · {relativeTime(entry.createdAt, now)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No activity recorded yet.</p>
        )}
      </section>

      {adding ? (
        <UserDialog
          onClose={() => setAdding(false)}
          onSave={async (input) => {
            await onCreate(input as NewUserInput)
          }}
          user={null}
        />
      ) : null}
      {editing ? (
        <UserDialog
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            await onUpdate(input as UpdateUserInput)
          }}
          user={editing}
        />
      ) : null}
      {resetting ? (
        <SecretDialog
          onClose={() => setResetting(null)}
          onSave={(secret) => onReset(resetting.id, secret)}
          user={resetting}
        />
      ) : null}

      {busy ? <p className="muted">Saving…</p> : null}
    </div>
  )
}
