const dateOnly = /^\d{4}-\d{2}-\d{2}$/

function parse(value: string): Date {
  return new Date(dateOnly.test(value) ? `${value}T00:00:00` : value)
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const dayFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
})

const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function formatDate(value: string): string {
  return dateFormatter.format(parse(value))
}

export function formatDateTime(value: string): string {
  const date = parse(value)
  return `${dayFormatter.format(date)}, ${timeFormatter.format(date)}`
}

export function relativeTime(value: string, now: Date): string {
  const diffMs = now.getTime() - parse(value).getTime()

  if (diffMs < 45_000) {
    return 'Just now'
  }

  const minutes = Math.floor(diffMs / 60_000)
  if (minutes < 60) {
    return `${Math.max(1, minutes)} min ago`
  }

  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    return `${hours} h ago`
  }

  const days = Math.floor(hours / 24)
  if (days < 7) {
    return `${days} d ago`
  }

  return formatDate(value)
}

export function elapsedText(startValue: string, endValue: string | null, now: Date): string {
  const start = parse(startValue).getTime()
  const end = endValue ? parse(endValue).getTime() : now.getTime()
  const minutes = Math.max(0, Math.floor((end - start) / 60_000))

  if (minutes < 1) {
    return '< 1 min'
  }

  if (minutes < 60) {
    return `${minutes} min`
  }

  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  if (hours < 24) {
    return remainingMinutes > 0 ? `${hours} h ${remainingMinutes} min` : `${hours} h`
  }

  const days = Math.floor(hours / 24)
  const remainingHours = hours % 24

  return remainingHours > 0 ? `${days} d ${remainingHours} h` : `${days} d`
}
