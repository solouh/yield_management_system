import { CircleAlert, LoaderCircle } from 'lucide-react'

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="state-panel">
      <LoaderCircle className="state-panel__spin" size={22} aria-hidden="true" />
      <p>{label}</p>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state-panel state-panel--error">
      <CircleAlert size={22} aria-hidden="true" />
      <div>
        <strong>Could not load this view</strong>
        <p>{message}</p>
      </div>
      {onRetry ? (
        <button className="button button--ghost" onClick={onRetry} type="button">
          Try again
        </button>
      ) : null}
    </div>
  )
}
