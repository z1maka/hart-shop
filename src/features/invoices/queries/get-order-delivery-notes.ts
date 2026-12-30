import { parseRequisitesSnapshot } from '@/config/requisites'
import { DeliveryNoteStatus, InvoiceStatus } from '@/db/enums'
import { accountShortLabel } from '@/features/billing'
import {
  dottedDate,
  invoiceBlockOf,
  type InvoiceBlock,
  type InvoiceParty,
} from '@/features/invoices/model/invoice'
import { prefillOf } from '@/features/invoices/queries/get-order-invoices'
import type { DeliveryNoteRow } from '@/features/invoices/repository/delivery-note-repository'
import { deliveryNoteService } from '@/features/invoices/services/delivery-note-service'
import { invoiceService } from '@/features/invoices/services/invoice-service'
import { orderRepository } from '@/features/orders'
import { formatDateIsoKyiv } from '@/lib/datetime'
import { env } from '@/lib/env'
import { createMoney, Currency, formatMoney } from '@/lib/money'
import { taxIdLabel } from '@/lib/tax-id'

export type DeliveryNoteSummaryView = {
  readonly id: string
  readonly number: number
  readonly issuedOn: string
  readonly totalLabel: string
  readonly buyerName: string
  readonly buyerTaxLine: string | null
  readonly sellerName: string
}

export type PayeeOption = {
  readonly iban: string
  readonly recipient: string
  // The admin's name for the account, its bank and the IBAN's tail.
  readonly label: string
}

export type OrderDeliveryNotesView = {
  readonly orderId: string
  // Why the order takes no note; null when it can have one.
  readonly block: InvoiceBlock | null
  readonly live: DeliveryNoteSummaryView | null
  // Newest first.
  readonly voided: readonly DeliveryNoteSummaryView[]
  // The buyer of the live invoice; without one, the partner's card or blank.
  readonly prefill: InvoiceParty
  readonly payees: readonly PayeeOption[]
  // The account the order was told to pay to; null on an order from before
  // accounts were kept on it — the admin picks one.
  readonly defaultPayeeIban: string | null
  readonly isPaid: boolean
  readonly nextNumber: number
  // Today, on the shop's clock.
  readonly defaultIssuedOn: string
  // The page the buyer opens without signing in; it shows the live note only.
  readonly buyerLink: string
}

// The admin only: the caller checks the session.
export async function getOrderDeliveryNotes(
  orderId: string,
  now: Date,
): Promise<OrderDeliveryNotesView | null> {
  const order = await orderRepository.findById(orderId)
  if (!order) return null

  const [notes, invoices, nextNumber, payees] = await Promise.all([
    deliveryNoteService.listForOrder(orderId),
    invoiceService.listForOrder(orderId),
    deliveryNoteService.nextNumber(),
    deliveryNoteService.payeeAccountsFor(order),
  ])
  const live = notes.find((note) => note.status === DeliveryNoteStatus.Issued)
  const invoice = invoices.find((entry) => entry.status === InvoiceStatus.Issued)

  return {
    orderId,
    block: invoiceBlockOf(order),
    live: live ? summaryOf(live) : null,
    voided: notes.filter((note) => note.status === DeliveryNoteStatus.Void).map(summaryOf),
    prefill: invoice?.buyer ?? (await prefillOf(order.resellerId)),
    payees: payees.map((account) => ({
      iban: account.iban,
      recipient: account.recipient,
      label: accountShortLabel(account),
    })),
    defaultPayeeIban: parseRequisitesSnapshot(order.bankRequisites)?.iban ?? null,
    isPaid: order.paidAt !== null,
    nextNumber,
    defaultIssuedOn: formatDateIsoKyiv(now),
    buyerLink: new URL(`/order/${order.accessToken}/delivery-note/`, env.NEXT_PUBLIC_SITE_URL).href,
  }
}

function summaryOf(note: DeliveryNoteRow): DeliveryNoteSummaryView {
  return {
    id: note.id,
    number: note.number,
    issuedOn: dottedDate(note.issuedOn),
    totalLabel: formatMoney(createMoney(note.totalCents, Currency.Uah)),
    buyerName: note.buyer.name,
    sellerName: note.seller.name,
    buyerTaxLine: note.buyer.taxId ? `${taxIdLabel(note.buyer.taxId)} ${note.buyer.taxId}` : null,
  }
}
