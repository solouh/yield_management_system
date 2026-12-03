import { Link } from 'react-router-dom'

export function NotFoundScreen() {
  return (
    <div className="screen">
      <div className="empty-state">
        <p className="empty-state__title">This batch is not available</p>
        <p className="muted">
          It may belong to another owner, or the link is out of date.
        </p>
        <Link className="button button--primary" to="/">
          Back to my batches
        </Link>
      </div>
    </div>
  )
}
