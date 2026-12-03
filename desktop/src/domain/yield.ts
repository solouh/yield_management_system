import type { Animal } from './types'

export interface YieldSummary {
  animalCount: number
  liveWeightKg: number
  carcassWeightKg: number
  cutWeightKg: number
  packages: number
  carcassYieldPct: number
  cutYieldPct: number
  wasteWeightKg: number
  wastePct: number
}

export const DEFAULT_DECIMALS = 2

/**
 * Rounds half away from zero, matching the .NET decimal behaviour used by the
 * original desktop domain.
 */
export function round(value: number, decimals = DEFAULT_DECIMALS): number {
  if (!Number.isFinite(value)) {
    return value
  }

  const shifted = Number(`${value}e${decimals}`)
  const rounded = Math.round(Math.abs(shifted)) * Math.sign(shifted)
  return Number(`${rounded}e-${decimals}`)
}

export function percent(part: number, whole: number): number {
  if (whole <= 0) {
    return 0
  }

  return round((part / whole) * 100)
}

export function cutWeight(animal: Animal): number {
  return animal.yieldLines.reduce((total, line) => total + line.weightKg, 0)
}

export function carcassYield(animal: Animal): number | null {
  if (animal.hotCarcassKg == null || animal.hotCarcassKg <= 0) {
    return null
  }

  return percent(animal.hotCarcassKg, animal.liveWeightKg)
}

export function cutYield(animal: Animal): number | null {
  if (animal.hotCarcassKg == null || animal.hotCarcassKg <= 0) {
    return null
  }

  return percent(cutWeight(animal), animal.hotCarcassKg)
}

export function summarize(animals: readonly Animal[]): YieldSummary {
  const liveWeightKg = animals.reduce((total, animal) => total + animal.liveWeightKg, 0)
  const carcassWeightKg = animals.reduce(
    (total, animal) => total + (animal.hotCarcassKg ?? 0),
    0,
  )
  const cutWeightKg = animals.reduce((total, animal) => total + cutWeight(animal), 0)
  const packages = animals.reduce(
    (total, animal) =>
      total + animal.yieldLines.reduce((lineTotal, line) => lineTotal + line.packages, 0),
    0,
  )
  const wasteWeightKg = Math.max(0, carcassWeightKg - cutWeightKg)

  return {
    animalCount: animals.length,
    liveWeightKg,
    carcassWeightKg,
    cutWeightKg,
    packages,
    carcassYieldPct: percent(carcassWeightKg, liveWeightKg),
    cutYieldPct: percent(cutWeightKg, carcassWeightKg),
    wasteWeightKg,
    wastePct: percent(wasteWeightKg, carcassWeightKg),
  }
}
