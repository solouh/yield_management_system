import { describe, expect, it } from 'vitest'
import { parseOwnerList } from './ownerList'

describe('parseOwnerList', () => {
  it('reads comma and tab separated rows', () => {
    const result = parseOwnerList('H-101, 85.5\nH-102\t91.2')
    expect(result.errors).toEqual([])
    expect(result.rows).toEqual([
      { tagNumber: 'H-101', liveWeightKg: 85.5 },
      { tagNumber: 'H-102', liveWeightKg: 91.2 },
    ])
  })

  it('skips a header and accepts whitespace separated weights', () => {
    const result = parseOwnerList('TAG, LIVE WEIGHT\nH-101 85.5 kg')
    expect(result.errors).toEqual([])
    expect(result.rows).toEqual([{ tagNumber: 'H-101', liveWeightKg: 85.5 }])
  })

  it('reports duplicate tags and invalid weights', () => {
    const result = parseOwnerList('H-101, 85.5\nh-101, 90\nH-102, nope')
    expect(result.rows).toHaveLength(1)
    expect(result.errors).toEqual([
      'Line 2: tag H-101 appears more than once.',
      'Line 3: enter a live weight between 0.1 and 2000 kg.',
    ])
  })

  it('rejects an empty list', () => {
    expect(parseOwnerList('   ').errors).toEqual(['Paste at least one TAG, WEIGHT line.'])
  })
})
