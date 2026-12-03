export function isoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function todayIso(): string {
  return isoDate(new Date())
}

export function monthStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export function monthEnd(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0)
}

export function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1)
}

export function monthLabel(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(date)
}

export interface CalendarCell {
  date: Date
  iso: string
  inMonth: boolean
}

export function buildMonthCells(month: Date): CalendarCell[] {
  const first = monthStart(month)
  const startWeekday = (first.getDay() + 6) % 7 // Monday = 0
  const cells: CalendarCell[] = []
  const total = 42

  for (let index = 0; index < total; index += 1) {
    const date = new Date(first.getFullYear(), first.getMonth(), index - startWeekday + 1)
    cells.push({
      date,
      iso: isoDate(date),
      inMonth: date.getMonth() === first.getMonth(),
    })
  }

  return cells
}

export function formatDayLong(value: string): string {
  const date = new Date(`${value}T00:00:00`)
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}
