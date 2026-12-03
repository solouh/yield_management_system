import { describe, expect, it } from 'vitest'
import { calculateExpiry, defaultDays, resolveDays } from './shelfLife'
import { StorageType, type ShelfLifeRule } from './types'

const rules: ShelfLifeRule[] = [
  { animalKindId: null, cutName: null, storageType: StorageType.Fresh, days: 7, isActive: true },
  { animalKindId: null, cutName: 'Offal', storageType: StorageType.Fresh, days: 3, isActive: true },
  { animalKindId: 1, cutName: null, storageType: StorageType.Fresh, days: 10, isActive: true },
  { animalKindId: 1, cutName: 'Ham', storageType: StorageType.Fresh, days: 20, isActive: true },
  { animalKindId: null, cutName: null, storageType: StorageType.Frozen, days: 180, isActive: true },
]

describe('resolveDays', () => {
  it.each([
    [1, 'Ham', StorageType.Fresh, 20],
    [1, 'ham', StorageType.Fresh, 20],
    [1, 'Loin', StorageType.Fresh, 10],
    [2, 'Offal', StorageType.Fresh, 3],
    [2, 'Loin', StorageType.Fresh, 7],
    [2, 'Ham', StorageType.Frozen, 180],
    [1, 'Offal', StorageType.Frozen, 180],
  ])('prefers the most specific rule for kind %i, cut %s, storage %i', (kindId, cut, storage, expected) => {
    expect(resolveDays(storage, kindId, cut, rules)).toBe(expected)
  })

  it('falls back to the storage defaults', () => {
    expect(defaultDays(StorageType.Fresh)).toBe(7)
    expect(defaultDays(StorageType.Frozen)).toBe(180)
    expect(defaultDays(StorageType.Cured)).toBe(30)
    expect(resolveDays(StorageType.Cured, 99, 'Unknown', [])).toBe(30)
  })

  it('ignores inactive rules', () => {
    const inactive: ShelfLifeRule[] = [
      { animalKindId: null, cutName: null, storageType: StorageType.Fresh, days: 1, isActive: false },
    ]

    expect(resolveDays(StorageType.Fresh, 1, 'Ham', inactive)).toBe(7)
  })
})

describe('calculateExpiry', () => {
  it('adds the resolved days to the pack date', () => {
    expect(calculateExpiry('2026-11-01T15:30:00', StorageType.Fresh, 1, 'Ham', rules)).toBe(
      '2026-11-21',
    )
  })
})
