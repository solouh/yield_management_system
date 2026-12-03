import { Bell, Building2, LogOut, MapPin, Monitor, Moon, Phone, Sun } from 'lucide-react'
import type { ThemePreference } from '../theme/theme'
import type { Operation, Owner } from '../domain/types'

interface AccountScreenProps {
  owner: Owner
  operation: Operation
  themePreference: ThemePreference
  onThemeChange: (preference: ThemePreference) => void
  onSignOut: () => void
}

const THEMES: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

export function AccountScreen({
  owner,
  operation,
  themePreference,
  onThemeChange,
  onSignOut,
}: AccountScreenProps) {
  return (
    <div className="screen">
      <header className="screen__header">
        <div>
          <p className="eyebrow">Your account</p>
          <h1>Account</h1>
          <p className="muted">Details shared with your slaughterhouse.</p>
        </div>
      </header>

      <section className="panel profile-card">
        <div className="avatar avatar--large" aria-hidden="true">
          {owner.name
            .split(' ')
            .map((part) => part[0])
            .slice(0, 2)
            .join('')}
        </div>
        <div>
          <h2>{owner.name}</h2>
          <p className="muted">Batch owner</p>
        </div>
      </section>

      <section className="panel">
        <div className="panel__heading">
          <h2>Contact</h2>
        </div>
        <dl className="detail-list">
          <div>
            <dt>
              <Phone size={15} aria-hidden="true" /> Phone
            </dt>
            <dd>{owner.phone}</dd>
          </div>
          <div>
            <dt>
              <MapPin size={15} aria-hidden="true" /> Address
            </dt>
            <dd>{owner.address}</dd>
          </div>
        </dl>
      </section>

      <section className="panel">
        <div className="panel__heading">
          <h2>Slaughterhouse</h2>
        </div>
        <div className="operation-row">
          <span className="operation-mark" aria-hidden="true">
            <Building2 size={18} />
          </span>
          <div>
            <strong>{operation.name}</strong>
            <p className="muted">
              {operation.phone} · {operation.address}
            </p>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel__heading">
          <h2>Appearance</h2>
          <span className="muted">Light or dark</span>
        </div>
        <div className="theme-choices" role="group" aria-label="Theme">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button
              aria-pressed={themePreference === value}
              className="theme-choice"
              key={value}
              onClick={() => onThemeChange(value)}
              type="button"
            >
              <Icon size={17} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="panel panel--row">
        <div className="row-icon">
          <Bell size={17} aria-hidden="true" />
        </div>
        <div>
          <strong>Notifications</strong>
          <p className="muted">Stage alerts are coming with the online version.</p>
        </div>
        <span className="pill pill--soft">Soon</span>
      </section>

      <button className="button button--danger-ghost" onClick={onSignOut} type="button">
        <LogOut size={16} aria-hidden="true" />
        Sign out
      </button>

      <p className="screen__footnote">YieldTrack Owner · preview build</p>
    </div>
  )
}
