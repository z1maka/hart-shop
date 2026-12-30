import { describe, expect, it } from 'vitest'
import { COMPANY } from '@/config/company'
import {
  deliveryNoteBasis,
  nextDeliveryNoteNumber,
  payeeAccounts,
  sellerAddressLines,
} from '@/features/invoices/model/delivery-note'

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

describe('the seller on the note', () => {
  const account = (iban: string, taxId: string) => ({
    name: iban,
    recipient: `ФОП ${iban}`,
    iban,
    taxId,
    bankName: 'Банк',
    bankEdrpou: '14360570',
  })
  const own = account('UA1', COMPANY.taxId)
  const other = account('UA2', '3165519160')

  it('offers the order’s account first and once, then the shop’s others', () => {
    expect(payeeAccounts(other, [own, other])).toEqual([other, own])
    expect(payeeAccounts(null, [own, other])).toEqual([own, other])
  })

  it('keeps an account since deleted from the shop’s list', () => {
    expect(payeeAccounts(other, [own])).toEqual([other, own])
  })

  it('prints the address only for the ФОП it belongs to', () => {
    expect(sellerAddressLines(own)).toEqual(COMPANY.addressLines)
    expect(sellerAddressLines(other)).toEqual([])
  })
})
