import { WeightUnit } from './types'

export const POUNDS_PER_KILOGRAM = 2.204622621848776

export function fromKg(kilograms: number, unit: WeightUnit): number {
  return unit === WeightUnit.Pounds ? kilograms * POUNDS_PER_KILOGRAM : kilograms
}

export function toKg(value: number, unit: WeightUnit): number {
  return unit === WeightUnit.Pounds ? value / POUNDS_PER_KILOGRAM : value
}

export function symbol(unit: WeightUnit): string {
  return unit === WeightUnit.Pounds ? 'lb' : 'kg'
}

export function weightUnitName(unit: WeightUnit): string {
  return unit === WeightUnit.Pounds ? 'Pounds (lb)' : 'Kilograms (kg)'
}

function formatNumber(value: number, decimals: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

export function formatWeight(kilograms: number, unit: WeightUnit, decimals = 1): string {
  return `${formatNumber(fromKg(kilograms, unit), decimals)} ${symbol(unit)}`
}

export function formatWeightNumber(kilograms: number, unit: WeightUnit, decimals = 1): string {
  return formatNumber(fromKg(kilograms, unit), decimals)
}
