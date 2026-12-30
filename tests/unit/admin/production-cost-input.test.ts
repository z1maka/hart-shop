import { describe, expect, it } from 'vitest'
import {
  productionCostInput,
  typedProductionCostCents,
} from '@/features/admin/model/production-cost-input'

describe('productionCostInput', () => {
  it('opens blank while the cost is not entered', () => {
    expect(productionCostInput(null)).toBe('')
  })

  it('shows the saved cost in hryvnias', () => {
    expect(productionCostInput(230_000)).toBe('2300')
  })
})

describe('typedProductionCostCents', () => {
  it('reads hryvnias, with kopiyky after a comma or a dot', () => {
    expect(typedProductionCostCents(' 2300 ')).toBe(230_000)
    expect(typedProductionCostCents('2300,50')).toBe(230_050)
    expect(typedProductionCostCents('2300.5')).toBe(230_050)
  })

  it('takes a blank field as not entered', () => {
    expect(typedProductionCostCents('  ')).toBeNull()
  })

  it('refuses zero, signs, letters and a cost past the bound', () => {
    for (const input of ['0', '-5', 'сто', '100001']) {
      expect(typedProductionCostCents(input)).toBeUndefined()
    }
  })
})
