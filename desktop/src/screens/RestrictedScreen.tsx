import { ShieldAlert } from 'lucide-react'

export function RestrictedScreen() {
  return (
    <div className="page">
      <section className="empty-state empty-state--large">
        <ShieldAlert size={28} aria-hidden="true" />
        <strong>Admin only</strong>
        <p className="muted">
          Only an Admin account can open accounts and sync settings. Ask an Admin to sign in or to
          change your role.
        </p>
      </section>
    </div>
  )
}
