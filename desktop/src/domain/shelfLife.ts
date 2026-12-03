import { parseTimestamp, toDateOnly } from './time'
import { StorageType, type ShelfLifeRule } from './types'

export function defaultDays(storage: StorageType): number {
  switch (storage) {
    case StorageType.Frozen:
      return 180
    case StorageType.Cured:
      return 30
    default:
      return 7
  }
}

function normalized(value: string | null | undefined): string {
  return (value ?? '').trim().toLocaleLowerCase()
}

/**
 * Most specific active rule wins: kind + cut, then kind, then cut, then global.
 */
export function resolveDays(
  storage: StorageType,
  animalKindId: number | null,
  cutName: string | null,
  rules: readonly ShelfLifeRule[],
): number {
  const match = rules
    .filter((rule) => rule.isActive && rule.storageType === storage)
    .filter((rule) => rule.animalKindId === null || rule.animalKindId === animalKindId)
    .filter(
      (rule) =>
        normalized(rule.cutName) === '' || normalized(rule.cutName) === normalized(cutName),
    )
    .sort((a, b) => {
      const specificityA = (a.animalKindId !== null ? 2 : 0) + (normalized(a.cutName) ? 1 : 0)
      const specificityB = (b.animalKindId !== null ? 2 : 0) + (normalized(b.cutName) ? 1 : 0)
      return specificityB - specificityA || a.days - b.days
    })[0]

  return match?.days ?? defaultDays(storage)
}

export function calculateExpiry(
  packDate: string,
  storage: StorageType,
  animalKindId: number | null,
  cutName: string | null,
  rules: readonly ShelfLifeRule[],
): string {
  const date = parseTimestamp(packDate)
  date.setDate(date.getDate() + Math.max(0, resolveDays(storage, animalKindId, cutName, rules)))
  return toDateOnly(date)
}
