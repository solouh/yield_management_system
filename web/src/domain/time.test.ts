import { describe, expect, it } from 'vitest'
import { elapsedText, formatDate, formatDateTime, relativeTime } from './time'

const now = new Date('2026-12-03T10:00:00')

describe('relativeTime', () => {
  it('treats the last few seconds as just now', () => {
    expect(relativeTime('2026-12-03T09:59:40', now)).toBe('Just now')
  })

  it('uses minutes under an hour', () => {
    expect(relativeTime('2026-12-03T09:55:00', now)).toBe('5 min ago')
  })

  it('uses hours under a day', () => {
    expect(relativeTime('2026-12-03T07:00:00', now)).toBe('3 h ago')
  })

  it('uses days under a week', () => {
    expect(relativeTime('2026-12-01T10:00:00', now)).toBe('2 d ago')
  })

  it('falls back to a dated label after a week', () => {
    expect(relativeTime('2026-11-24T10:00:00', now)).toBe('24 Nov 2026')
  })
})

describe('elapsedText', () => {
  it('reports an open stage against the current time', () => {
    expect(elapsedText('2026-12-03T08:00:00', null, now)).toBe('2 h')
  })

  it('includes minutes when there are any', () => {
    expect(elapsedText('2026-12-03T08:00:00', null, new Date('2026-12-03T10:05:00'))).toBe(
      '2 h 5 min',
    )
  })

  it('handles sub-minute stages', () => {
    expect(elapsedText('2026-12-03T09:59:30', null, now)).toBe('< 1 min')
  })

  it('uses days for long stages', () => {
    expect(elapsedText('2026-12-02T08:00:00', null, now)).toBe('1 d 2 h')
  })
})

describe('date labels', () => {
  it('uses a day-first date', () => {
    expect(formatDate('2026-12-01T08:30:00')).toBe('1 Dec 2026')
  })

  it('includes the time for stage records', () => {
    expect(formatDateTime('2026-12-01T08:30:00')).toBe('1 Dec, 08:30')
  })
})
