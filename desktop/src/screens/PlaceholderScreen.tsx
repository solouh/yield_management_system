import type { LucideIcon } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'

export function PlaceholderScreen({
  title,
  eyebrow,
  description,
  icon: Icon,
  next,
}: {
  title: string
  eyebrow: string
  description: string
  icon: LucideIcon
  next: string[]
}) {
  return (
    <div className="page">
      <PageHeader description={description} eyebrow={eyebrow} title={title} />

      <section className="placeholder">
        <span className="placeholder__icon" aria-hidden="true">
          <Icon size={26} />
        </span>
        <h2>Coming in the next migration slice</h2>
        <p className="muted">
          The dashboard, batch book and batch record are being wired to the live SQLite
          database first. This workspace follows once those writes are in place.
        </p>
        <ul>
          {next.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
