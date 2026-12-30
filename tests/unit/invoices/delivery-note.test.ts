import { describe, expect, it } from 'vitest'
import { deliveryNoteBasis, nextDeliveryNoteNumber } from '@/features/invoices/model/delivery-note'

describe('nextDeliveryNoteNumber', () => {
  it('starts at 1 and carries on from the highest number taken', () => {
    expect(nextDeliveryNoteNumber(null)).toBe(1)
    expect(nextDeliveryNoteNumber(57)).toBe(58)
  })
})

describe('deliveryNoteBasis', () => {
  const invoice = { number: 344, issuedOn: '2026-11-05' }

  it('names the invoice when there is one, else the order', () => {
    expect(deliveryNoteBasis({ invoice, orderReference: 'HART-2026-000046' })).toBe(
      'Рахунок на оплату № 344 від 05.11.2026',
    )
    expect(deliveryNoteBasis({ invoice: null, orderReference: 'HART-2026-000046' })).toBe(
      'Замовлення HART-2026-000046',
    )
  })

  it('stays empty for a partner order with neither', () => {
    expect(deliveryNoteBasis({ invoice: null, orderReference: null })).toBeNull()
  })
})
