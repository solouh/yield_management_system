export interface OwnerListRow {
  tagNumber: string
  liveWeightKg: number
}

export interface OwnerListParseResult {
  rows: OwnerListRow[]
  errors: string[]
}

export function parseOwnerList(text: string): OwnerListParseResult {
  const rows: OwnerListRow[] = []
  const errors: string[] = []
  const seen = new Set<string>()

  text.split(/\r?\n/).forEach((line, index) => {
    const raw = line.trim()
    if (!raw) return
    if (index === 0 && /tag/i.test(raw) && /weight|live|kg/i.test(raw)) return

    let parts = raw
      .split(/[\t,;]+/)
      .map((part) => part.trim())
      .filter(Boolean)
    if (parts.length === 1) {
      parts = raw.split(/\s+/).filter(Boolean)
    }
    if (parts.length < 2) {
      errors.push(`Line ${index + 1}: use TAG, WEIGHT.`)
      return
    }

    const tagNumber = parts[0].toUpperCase()
    const weightText = parts[1].replace(/kg/i, '').trim()
    const liveWeightKg = Number(weightText)

    if (!tagNumber) {
      errors.push(`Line ${index + 1}: the tag is empty.`)
      return
    }
    if (seen.has(tagNumber)) {
      errors.push(`Line ${index + 1}: tag ${tagNumber} appears more than once.`)
      return
    }
    if (!Number.isFinite(liveWeightKg) || liveWeightKg <= 0 || liveWeightKg > 2000) {
      errors.push(`Line ${index + 1}: enter a live weight between 0.1 and 2000 kg.`)
      return
    }

    seen.add(tagNumber)
    rows.push({ tagNumber, liveWeightKg })
  })

  if (rows.length === 0 && errors.length === 0) {
    errors.push('Paste at least one TAG, WEIGHT line.')
  }

  return { rows, errors }
}

export function ownerListText(rows: OwnerListRow[]): string {
  return rows.map((row) => `${row.tagNumber}, ${row.liveWeightKg}`).join('\n')
}
