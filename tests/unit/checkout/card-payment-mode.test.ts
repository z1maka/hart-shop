import { describe, expect, it } from 'vitest'
import { CardPaymentMode, parseCardPaymentMode } from '@/config/payments'

describe('parseCardPaymentMode', () => {
  it('reads what the admin stored', () => {
    expect(parseCardPaymentMode('off')).toBe(CardPaymentMode.Off)
    expect(parseCardPaymentMode('on')).toBe(CardPaymentMode.On)
  })

  it('keeps card payment on for anything it does not know', () => {
    // A shop that never touched the switch must go on taking cards: a broken
    // or missing value must not quietly hide a way to pay.
    expect(parseCardPaymentMode(null)).toBe(CardPaymentMode.On)
    expect(parseCardPaymentMode('')).toBe(CardPaymentMode.On)
    expect(parseCardPaymentMode('disabled')).toBe(CardPaymentMode.On)
    expect(parseCardPaymentMode(false)).toBe(CardPaymentMode.On)
  })
})
