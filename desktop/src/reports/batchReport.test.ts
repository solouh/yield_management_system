import { describe, expect, it } from 'vitest'
import { createDemoBatchDetail } from '../data/demo'
import { buildIntakePdf, buildReleasePdf } from './batchReport'

function pdfHeader(bytes: number[]): string {
  return String.fromCharCode(...bytes.slice(0, 4))
}

describe('batch report PDFs', () => {
  const detail = createDemoBatchDetail(new Date('2026-12-03T10:00:00'))

  it('builds an intake sheet with live weights and signatures', () => {
    const bytes = buildIntakePdf(detail)

    expect(pdfHeader(bytes)).toBe('%PDF')
    expect(bytes.length).toBeGreaterThan(2_000)
  })

  it('builds a release form with the full batch summary', () => {
    const bytes = buildReleasePdf(detail)

    expect(pdfHeader(bytes)).toBe('%PDF')
    expect(bytes.length).toBeGreaterThan(2_000)
  })
})
