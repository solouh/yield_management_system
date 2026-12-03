import { describe, expect, it } from 'vitest'
import { cutWeight, carcassYield, cutYield, percent, round, summarize } from './yield'
import type { Animal } from './types'

function animal(live: number, carcass: number | null, cuts: [number, number][]): Animal {
  return {
    sequence: 1,
    liveWeightKg: live,
    hotCarcassKg: carcass,
    inspectionStatus: 1,
    yieldLines: cuts.map(([weightKg, packages]) => ({
      cutName: 'Cut',
      weightKg,
      packages,
      packDate: '2026-11-29',
      storageType: 0,
      expiryDate: '2026-12-06',
      isDisposed: false,
    })),
  }
}

describe('percent', () => {
  it('rounds the share to two decimals', () => {
    expect(percent(50, 200)).toBe(25)
    expect(percent(1, 3)).toBe(33.33)
  })

  it('returns zero for a zero or negative whole', () => {
    expect(percent(5, 0)).toBe(0)
    expect(percent(5, -2)).toBe(0)
  })
})

describe('round', () => {
  it('rounds half away from zero like the desktop domain', () => {
    expect(round(1.005, 2)).toBe(1.01)
    expect(round(-1.005, 2)).toBe(-1.01)
  })
})

describe('summarize', () => {
  it('computes the batch totals and yields', () => {
    const summary = summarize([
      animal(120, 90, [
        [30, 4],
        [20, 3],
      ]),
      animal(100, 80, [[25, 2]]),
    ])

    expect(summary.animalCount).toBe(2)
    expect(summary.liveWeightKg).toBe(220)
    expect(summary.carcassWeightKg).toBe(170)
    expect(summary.cutWeightKg).toBe(75)
    expect(summary.packages).toBe(9)
    expect(summary.carcassYieldPct).toBe(77.27)
    expect(summary.cutYieldPct).toBe(44.12)
    expect(summary.wasteWeightKg).toBe(95)
    expect(summary.wastePct).toBe(55.88)
  })
})

describe('animal yields', () => {
  it('returns null without a carcass weight', () => {
    const subject = animal(100, null, [[10, 1]])

    expect(carcassYield(subject)).toBeNull()
    expect(cutYield(subject)).toBeNull()
    expect(cutWeight(subject)).toBe(10)
  })

  it('computes from the live and carcass weights', () => {
    const subject = animal(100, 60, [[30, 2]])

    expect(carcassYield(subject)).toBe(60)
    expect(cutYield(subject)).toBe(50)
  })
})
