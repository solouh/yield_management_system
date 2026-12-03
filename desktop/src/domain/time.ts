const timestampPattern = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(\.\d+)?$/

export function parseTimestamp(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00`)
  }

  const match = timestampPattern.exec(value)
  if (match) {
    const fraction = match[3] ? match[3].slice(0, 4) : ''
    return new Date(`${match[1]}T${match[2]}${fraction}`)
  }

  return new Date(value)
}

export function toDateOnly(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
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
  return dateFormatter.format(parseTimestamp(value))
}

export function formatDateTime(value: string): string {
  const date = parseTimestamp(value)
  return `${dayFormatter.format(date)}, ${timeFormatter.format(date)}`
}

export function relativeTime(value: string, now: Date): string {
  const diffMs = now.getTime() - parseTimestamp(value).getTime()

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
  const start = parseTimestamp(startValue).getTime()
  const end = endValue ? parseTimestamp(endValue).getTime() : now.getTime()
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
