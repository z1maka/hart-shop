import type { BankAccountDraft } from '@/config/requisites'
import { OrderStatus } from '@/db/enums'
import { dottedDate } from '@/features/invoices/model/invoice'

// A delivery note («видаткова накладна») is made out for an order paid any way
// (owner, 30.12.2026); only a cancelled or returned one hands nothing over.
const CLOSED_STATUSES: ReadonlySet<string> = new Set([OrderStatus.Cancelled, OrderStatus.Refunded])

export function takesDeliveryNote(status: string): boolean {
  return !CLOSED_STATUSES.has(status)
}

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

const NAME_SEPARATORS = /[^\p{L}’'-]+/u
const SOLE_TRADER_WORD = 'фоп'

function nameWords(name: string): string[] {
  return name
    .toLowerCase()
    .replaceAll('’', "'")
    .split(NAME_SEPARATORS)
    .filter((word) => word !== '' && word !== SOLE_TRADER_WORD)
}

// Cash on delivery is paid out to the holder of the carrier's cabinet the
// waybill came from. The cabinet knows them by name only, so an account is
// theirs when its holder's surname and first name are both in that name. Two
// different holders fitting, or none, is no answer: the admin picks.
export function accountOfSender(
  senderName: string,
  accounts: readonly BankAccountDraft[],
): BankAccountDraft | null {
  const sender = new Set(nameWords(senderName))
  const fitting = accounts.filter((account) => {
    const [surname, firstName] = nameWords(account.recipient)
    return surname && firstName && sender.has(surname) && sender.has(firstName)
  })
  const holders = new Set(fitting.map((account) => account.taxId))
  return holders.size === 1 ? (fitting.at(0) ?? null) : null
}
