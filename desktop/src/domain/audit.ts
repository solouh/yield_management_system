const ACTION_LABELS: Record<string, string> = {
  'auth.setup': 'Admin account created',
  'auth.login': 'Signed in',
  'auth.logout': 'Signed out',
  'auth.login_failed': 'Sign-in failed',
  'auth.secret_changed': 'Credential changed',
  'user.created': 'User created',
  'user.updated': 'User updated',
  'user.secret_reset': 'User credential reset',
  'user.disabled': 'User disabled',
  'user.enabled': 'User enabled',
  'batch.started': 'Batch started',
  'batch.stage_completed': 'Stage completed',
  'booking.confirmed': 'Booking confirmed',
  'booking.declined': 'Booking declined',
  'booking.cancelled': 'Booking cancelled',
  'booking.restored': 'Booking restored',
  'booking.moved': 'Booking moved',
  'booking.request_dismissed': 'Booking request dismissed',
  'arrival.approved': 'Arrival approved',
  'arrival.rejected': 'Arrival rejected',
  'arrival.cloud_applied': 'Owner weight list applied',
  'owner.link_created': 'Owner link created',
}

const ENTITY_LABELS: Record<string, string> = {
  booking: 'Booking',
  batch: 'Batch',
  arrival: 'Arrival',
  user: 'User',
  auth: 'Sign-in',
  owner: 'Owner',
}

export function auditLabel(action: string): string {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action]
  return action
    .replaceAll('.', ' ')
    .replaceAll('_', ' ')
    .replace(/^\w/, (character) => character.toUpperCase())
}

export function auditEntityLabel(entityType: string | null): string {
  if (!entityType) return 'System'
  return ENTITY_LABELS[entityType] ?? entityType
}

function detailValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

export function auditDetails(detailsJson: string | null): string {
  if (!detailsJson) return 'No extra details'
  try {
    const parsed = JSON.parse(detailsJson) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return detailValue(parsed)
    }
    const parts = Object.entries(parsed).map(([key, value]) => {
      const label = key
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replaceAll('_', ' ')
        .toLowerCase()
      return `${label}: ${detailValue(value)}`
    })
    return parts.length > 0 ? parts.join(' · ') : 'No extra details'
  } catch {
    return detailsJson
  }
}
