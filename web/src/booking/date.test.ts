import { describe, expect, it } from 'vitest'
import { buildMonthCells, isoDate, monthEnd, monthLabel, monthStart, todayIso } from './date'
import { bookingStatusLabel, slotLabel } from './types'

describe('booking dates', () => {
  it('builds a six-week Monday-first grid', () => {
    const cells = buildMonthCells(new Date(2026, 11, 1))
    expect(cells).toHaveLength(42)
    expect(cells[0].date.getDay()).toBe(1) // Monday
    expect(cells.some((cell) => cell.iso === '2026-12-01' && cell.inMonth)).toBe(true)
  })

  it('uses local calendar dates without UTC drift', () => {
    expect(isoDate(new Date(2026, 0, 2, 23, 30))).toBe('2026-01-02')
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(monthEnd(new Date(2026, 1, 3))).toEqual(new Date(2026, 1, 28))
  })

  it('labels the month and slots', () => {
    expect(monthLabel(monthStart(new Date(2026, 11, 3)))).toBe('December 2026')
    expect(slotLabel(0)).toBe('06:00 – 13:00')
    expect(slotLabel(1)).toBe('13:00 – 20:00')
    expect(bookingStatusLabel('requested')).toBe('Awaiting call')
  })
})
