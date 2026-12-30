import {
  hryvniasToKopiykas,
  kopiykasToHryvnias,
  parseDecimalInput,
} from '@/features/admin/model/product-form'

// The same bound as the cost on the product's page.
export const PRODUCTION_COST_MAX_HRYVNIAS = 100_000

export function productionCostInput(cents: number | null): string {
  return cents === null ? '' : String(kopiykasToHryvnias(cents))
}

// The typed cost of one unit in kopiykas; blank means not entered (null),
// undefined that the field holds something else. Zero is refused: it would
// count the whole workshop price as earnings.
export function typedProductionCostCents(input: string): number | null | undefined {
  if (input.trim() === '') return null
  const hryvnias = parseDecimalInput(input)
  if (hryvnias === null || hryvnias <= 0 || hryvnias > PRODUCTION_COST_MAX_HRYVNIAS) {
    return undefined
  }
  return hryvniasToKopiykas(hryvnias)
}
