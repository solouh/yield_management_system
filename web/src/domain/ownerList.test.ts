import { describe, expect, it } from 'vitest'
import { ownerListText, parseOwnerList } from './ownerList'

describe('owner list', () => {
  it('parses the pasted sheet and exports it back', () => {
    const parsed = parseOwnerList('TAG, WEIGHT\nH-101, 85.5\nH-102, 91.2')
    expect(parsed.errors).toEqual([])
    expect(ownerListText(parsed.rows)).toBe('H-101, 85.5\nH-102, 91.2')
  })

  it('reports duplicate and invalid rows', () => {
    const parsed = parseOwnerList('H-101, 85.5\nh-101, 90\nH-102, heavy')
    expect(parsed.rows).toEqual([{ tagNumber: 'H-101', liveWeightKg: 85.5 }])
    expect(parsed.errors).toHaveLength(2)
  })
})
