export function nextBatchNumber(year: number, existingNumbers: readonly string[]): string {
  const prefix = `B-${year}-`
  const highest = existingNumbers
    .filter((number) => number.toUpperCase().startsWith(prefix.toUpperCase()))
    .map((number) => {
      const parsed = Number.parseInt(number.slice(prefix.length), 10)
      return Number.isFinite(parsed) ? parsed : 0
    })
    .reduce((max, value) => Math.max(max, value), 0)

  return `${prefix}${String(highest + 1).padStart(4, '0')}`
}
