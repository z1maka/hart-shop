// Whether checkout offers card payment. The owner pauses it in the admin while
// the acquirer account is being sorted out and turns it back on later; shared
// between the admin that sets it and the checkout that reads it.
export const CardPaymentMode = {
  On: 'on',
  Off: 'off',
} as const

export type CardPaymentMode = (typeof CardPaymentMode)[keyof typeof CardPaymentMode]

export const CARD_PAYMENT_MODE_KEY = 'checkout.card_payment_mode'

const MODES: ReadonlySet<string> = new Set(Object.values(CardPaymentMode))

// Nothing stored means nobody touched the switch: the shop keeps taking cards.
export function parseCardPaymentMode(value: unknown): CardPaymentMode {
  return typeof value === 'string' && MODES.has(value)
    ? (value as CardPaymentMode)
    : CardPaymentMode.On
}
