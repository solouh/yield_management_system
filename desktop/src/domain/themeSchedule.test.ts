import { describe, expect, it } from 'vitest'
import { isDarkAt, nextBoundary } from './themeSchedule'

describe('theme schedule', () => {
  it.each([
    [6, 59, true],
    [7, 0, false],
    [12, 0, false],
    [19, 29, false],
    [19, 30, true],
    [23, 59, true],
    [0, 0, true],
  ])('follows the night-shift window at %i:%i', (hour, minute, expected) => {
    expect(isDarkAt(new Date(2026, 10, 29, hour, minute, 0))).toBe(expected)
  })

  it('finds 7am after a night shift', () => {
    expect(nextBoundary(new Date(2026, 10, 29, 22, 15, 0))).toEqual(
      new Date(2026, 10, 30, 7, 0, 0),
    )
  })

  it('finds the same-day 7am early in the morning', () => {
    expect(nextBoundary(new Date(2026, 10, 29, 3, 0, 0))).toEqual(new Date(2026, 10, 29, 7, 0, 0))
  })

  it('finds 7:30pm during the day', () => {
    expect(nextBoundary(new Date(2026, 10, 29, 9, 0, 0))).toEqual(
      new Date(2026, 10, 29, 19, 30, 0),
    )
  })

  it('finds the same-day boundary just before dark', () => {
    expect(nextBoundary(new Date(2026, 10, 29, 19, 29, 59))).toEqual(
      new Date(2026, 10, 29, 19, 30, 0),
    )
  })
})
