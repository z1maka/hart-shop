import { describe, expect, it } from 'vitest'
import { OrderStatus } from '@/db/enums'
import {
  accountOfSender,
  deliveryNoteBasis,
  nextDeliveryNoteNumber,
  payeeAccounts,
  takesDeliveryNote,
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
  const own = account('UA1', '3172012013')
  const other = account('UA2', '3165519160')

  it('offers the order’s account first and once, then the shop’s others', () => {
    expect(payeeAccounts(other, [own, other])).toEqual([other, own])
    expect(payeeAccounts(null, [own, other])).toEqual([own, other])
  })

  it('keeps an account since deleted from the shop’s list', () => {
    expect(payeeAccounts(other, [own])).toEqual([other, own])
  })
})

describe('takesDeliveryNote', () => {
  it('refuses only a cancelled or returned order', () => {
    expect(takesDeliveryNote(OrderStatus.Pending)).toBe(true)
    expect(takesDeliveryNote(OrderStatus.Delivered)).toBe(true)
    expect(takesDeliveryNote(OrderStatus.Cancelled)).toBe(false)
    expect(takesDeliveryNote(OrderStatus.Refunded)).toBe(false)
  })
})

describe('accountOfSender', () => {
  const account = (recipient: string, taxId: string, iban: string) => ({
    name: iban,
    recipient,
    iban,
    taxId,
    bankName: 'Банк',
    bankEdrpou: '14360570',
  })
  const olena = account('ФОП Тестова Олена Іванівна', '3165519160', 'UA1')
  const olenaSecond = account('ФОП Тестова Олена Іванівна', '3165519160', 'UA2')
  const petro = account('ФОП Тестовий Петро Іванович', '3172012013', 'UA3')

  it('finds the holder whatever the word order and case', () => {
    expect(accountOfSender('ФОП ТЕСТОВА ОЛЕНА ІВАНІВНА', [petro, olena])).toEqual(olena)
    expect(accountOfSender('Олена Тестова', [petro, olena])).toEqual(olena)
  })

  it('takes the first of one holder’s accounts', () => {
    expect(accountOfSender('Тестова Олена', [olena, olenaSecond])).toEqual(olena)
  })

  it('gives no answer rather than a guess', () => {
    const namesake = account('ФОП Тестова Олена Петрівна', '1111111111', 'UA4')
    expect(accountOfSender('Приватна особа', [olena, petro])).toBeNull()
    expect(accountOfSender('Тестова Ірина', [olena, petro])).toBeNull()
    expect(accountOfSender('Тестова Олена', [olena, namesake])).toBeNull()
  })
})
