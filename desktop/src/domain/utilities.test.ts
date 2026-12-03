import { describe, expect, it } from 'vitest'
import { nextBatchNumber } from './batchNumber'
import { formatWeight, fromKg, toKg } from './weightUnits'
import { WeightUnit } from './types'

describe('nextBatchNumber', () => {
  it('starts at one', () => {
    expect(nextBatchNumber(2026, [])).toBe('B-2026-0001')
  })

  it.each([
    [['B-2026-0001'], 'B-2026-0002'],
    [['B-2026-0001', 'B-2026-0012'], 'B-2026-0013'],
    [['B-2025-0099', 'B-2026-0004', 'B-2026-0004'], 'B-2026-0005'],
    [['B-2025-0100'], 'B-2026-0001'],
  ])('increments the highest number for the year', (existing, expected) => {
    expect(nextBatchNumber(2026, existing)).toBe(expected)
  })
})

describe('weight units', () => {
  it('converts kg to lb and back', () => {
    const pounds = fromKg(100, WeightUnit.Pounds)
    expect(pounds).toBeCloseTo(220.4623, 3)
    expect(toKg(pounds, WeightUnit.Pounds)).toBeCloseTo(100, 8)
  })

  it('formats with the right symbol', () => {
    expect(formatWeight(12.34, WeightUnit.Kilograms)).toMatch(/kg$/)
    expect(formatWeight(12.34, WeightUnit.Pounds)).toMatch(/lb$/)
    expect(fromKg(12.34, WeightUnit.Pounds).toFixed(1)).toBe('27.2')
  })
})
