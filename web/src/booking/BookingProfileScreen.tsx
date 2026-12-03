import { useEffect, useState } from 'react'
import { LogOut, MapPin, ShieldCheck } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { changePassword, loadProfile, profileIsComplete, saveProfile, signOut } from './api'
import { useBookingAuth } from './BookingContext'
import { LocationPicker } from './LocationPicker'
import type { OwnerProfile } from './types'

interface FormState {
  farmName: string
  contactName: string
  phone: string
  address: string
  latitude: number | null
  longitude: number | null
}

const emptyForm: FormState = {
  farmName: '',
  contactName: '',
  phone: '',
  address: '',
  latitude: null,
  longitude: null,
}

export function BookingProfileScreen() {
  const { user, loading } = useBookingAuth()
  const [form, setForm] = useState<FormState>(emptyForm)
  const [ready, setReady] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    loadProfile(user.id)
      .then((profile: OwnerProfile | null) => {
        if (!active) return
        if (profile) {
          setForm({
            farmName: profile.farmName,
            contactName: profile.contactName,
            phone: profile.phone,
            address: profile.address,
            latitude: profile.latitude,
            longitude: profile.longitude,
          })
        }
        setReady(true)
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : String(reason))
          setReady(true)
        }
      })
    return () => {
      active = false
    }
  }, [user])

  if (loading) return <div className="booking-loading">Loading your profile…</div>
  if (!user) return <Navigate replace to="/book/login" />
  if (!ready) return <div className="booking-loading">Loading your profile…</div>

  const complete = profileIsComplete({
    id: user.id,
    email: user.email ?? '',
    ...form,
    updatedAt: null,
  })

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!user) return
    if (!complete) {
      setError('Add every field and pin your farm on the map.')
      return
    }
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const saved = await saveProfile(user, {
        email: user.email ?? '',
        ...form,
      })
      setForm({
        farmName: saved.farmName,
        contactName: saved.contactName,
        phone: saved.phone,
        address: saved.address,
        latitude: saved.latitude,
        longitude: saved.longitude,
      })
      setMessage('Farm profile saved. You can book now.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  async function updatePassword(event: React.FormEvent) {
    event.preventDefault()
    if (!user?.email) return
    setPasswordError(null)
    setPasswordMessage(null)
    if (newPassword.length < 8) {
      setPasswordError('Use at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.')
      return
    }
    try {
      await changePassword(user.email, currentPassword, newPassword)
      setPasswordMessage('Password changed.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (reason) {
      setPasswordError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  return (
    <div className="booking-stack">
      <section className="booking-page-heading">
        <div>
          <p className="eyebrow">Owner profile</p>
          <h1>Farm details</h1>
          <p className="muted">The slaughterhouse uses these details to confirm and collect.</p>
        </div>
      </section>

      {!complete ? (
        <div className="booking-callout booking-callout--warning">
          <strong>Profile incomplete — booking is locked until every field is filled.</strong>
        </div>
      ) : null}

      {message ? <div className="inline-success">{message}</div> : null}
      {error ? <div className="inline-error">{error}</div> : null}

      <form className="panel booking-profile" onSubmit={save}>
        <div className="booking-form__grid">
          <label className="field">
            <span>Farm name</span>
            <input
              onChange={(event) => setForm({ ...form, farmName: event.target.value })}
              required
              value={form.farmName}
            />
          </label>
          <label className="field">
            <span>Contact person</span>
            <input
              onChange={(event) => setForm({ ...form, contactName: event.target.value })}
              required
              value={form.contactName}
            />
          </label>
          <label className="field">
            <span>Phone</span>
            <input
              inputMode="tel"
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              required
              value={form.phone}
            />
          </label>
          <label className="field">
            <span>Email</span>
            <input readOnly type="email" value={user.email ?? ''} />
          </label>
        </div>

        <label className="field">
          <span>Pickup address</span>
          <textarea
            onChange={(event) => setForm({ ...form, address: event.target.value })}
            required
            rows={3}
            value={form.address}
          />
        </label>

        <div className="booking-map">
          <div className="panel__heading">
            <h2>
              <MapPin size={15} aria-hidden="true" />
              Farm location
            </h2>
            <span className="muted">
              {form.latitude !== null && form.longitude !== null
                ? `${form.latitude.toFixed(5)}, ${form.longitude.toFixed(5)}`
                : 'Tap the map to pin your farm'}
            </span>
          </div>
          <LocationPicker
            latitude={form.latitude}
            longitude={form.longitude}
            onChange={(latitude, longitude) => setForm((current) => ({ ...current, latitude, longitude }))}
          />
        </div>

        <button className="button button--primary" disabled={busy} type="submit">
          {busy ? 'Saving…' : 'Save farm profile'}
        </button>
      </form>

      <form className="panel booking-profile" onSubmit={updatePassword}>
        <div className="panel__heading">
          <h2>
            <ShieldCheck size={15} aria-hidden="true" />
            Change password
          </h2>
        </div>
        {passwordError ? <div className="inline-error">{passwordError}</div> : null}
        {passwordMessage ? <div className="inline-success">{passwordMessage}</div> : null}
        <label className="field">
          <span>Current password</span>
          <input
            autoComplete="current-password"
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
            type="password"
            value={currentPassword}
          />
        </label>
        <div className="booking-form__grid">
          <label className="field">
            <span>New password</span>
            <input
              autoComplete="new-password"
              minLength={8}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              type="password"
              value={newPassword}
            />
          </label>
          <label className="field">
            <span>Confirm new password</span>
            <input
              autoComplete="new-password"
              minLength={8}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              type="password"
              value={confirmPassword}
            />
          </label>
        </div>
        <button className="button button--ghost" type="submit">
          Change password
        </button>
      </form>

      <button className="button button--danger-ghost" onClick={() => signOut()} type="button">
        <LogOut size={15} aria-hidden="true" />
        Sign out
      </button>
    </div>
  )
}
