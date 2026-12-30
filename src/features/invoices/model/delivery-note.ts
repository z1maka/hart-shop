import type { BankAccountDraft } from '@/config/requisites'
import { dottedDate } from '@/features/invoices/model/invoice'

// A delivery note («видаткова накладна») is made out for the orders an
// invoice is for — see invoiceBlockOf.

// The shop kept no numbering of its own before (30.12.2026), so the first
// note is № 1. The admin may type any free number instead, and the next note
// carries on from the highest one.
const FIRST_DELIVERY_NOTE_NUMBER = 1

// What the integer column holds.
export const MAX_DELIVERY_NOTE_NUMBER = 2_147_483_647

export function nextDeliveryNoteNumber(highest: number | null): number {
  return highest === null ? FIRST_DELIVERY_NOTE_NUMBER : highest + 1
}

// What the goods were handed over on: the live invoice, else the order as the
// buyer knows it. A partner order with neither names nothing.
export function deliveryNoteBasis(input: {
  readonly invoice: { readonly number: number; readonly issuedOn: string } | null
  readonly orderReference: string | null
}): string | null {
  if (input.invoice) {
    return `Рахунок на оплату № ${input.invoice.number} від ${dottedDate(input.invoice.issuedOn)}`
  }
  return input.orderReference ? `Замовлення ${input.orderReference}` : null
}

// The accounts the money for an order may have come to: the one the order was
// told to pay to first, then the rest of the shop's.
export function payeeAccounts(
  orderAccount: BankAccountDraft | null,
  shopAccounts: readonly BankAccountDraft[],
): BankAccountDraft[] {
  if (!orderAccount) return [...shopAccounts]
  return [orderAccount, ...shopAccounts.filter((account) => account.iban !== orderAccount.iban)]
}
