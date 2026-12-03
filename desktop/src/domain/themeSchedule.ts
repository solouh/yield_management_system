const DARK_START_MINUTES = 19 * 60 + 30
const DARK_END_MINUTES = 7 * 60

function minutesOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes()
}

export function isDarkAt(date: Date): boolean {
  const minutes = minutesOfDay(date)
  return minutes >= DARK_START_MINUTES || minutes < DARK_END_MINUTES
}

export function nextBoundary(date: Date): Date {
  const minutes = minutesOfDay(date)
  const boundary = new Date(date)
  boundary.setSeconds(0, 0)

  if (minutes < DARK_END_MINUTES) {
    boundary.setHours(7, 0, 0, 0)
    return boundary
  }

  if (minutes >= DARK_START_MINUTES) {
    boundary.setDate(boundary.getDate() + 1)
    boundary.setHours(7, 0, 0, 0)
    return boundary
  }

  boundary.setHours(19, 30, 0, 0)
  return boundary
}
