import { parseRequisitesSnapshot } from '@/config/requisites'
import { DeliveryNoteStatus, InvoiceStatus, PaymentRoute, SalesChannel } from '@/db/enums'
import { accountShortLabel } from '@/features/billing'
import { dottedDate, type InvoiceParty } from '@/features/invoices/model/invoice'
import { accountOfSender, takesDeliveryNote } from '@/features/invoices/model/delivery-note'
import { prefillOf } from '@/features/invoices/queries/get-order-invoices'
import type { DeliveryNoteRow } from '@/features/invoices/repository/delivery-note-repository'
import { deliveryNoteService } from '@/features/invoices/services/delivery-note-service'
import { invoiceService } from '@/features/invoices/services/invoice-service'
import { orderRepository, type OrderRow } from '@/features/orders'
import { carrierAccountRepository } from '@/features/shipping'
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
  // False for a cancelled or returned order.
  readonly canIssue: boolean
  readonly live: DeliveryNoteSummaryView | null
  // Newest first.
  readonly voided: readonly DeliveryNoteSummaryView[]
  // The buyer of the live invoice; without one, the partner's card, or on a
  // site order whoever the parcel goes to.
  readonly prefill: InvoiceParty
  readonly payees: readonly PayeeOption[]
  // The account the order was told to pay to, or for cash on delivery the one
  // of the cabinet's holder; null when neither is known — the admin picks.
  readonly defaultPayeeIban: string | null
  // Whose Nova Poshta cabinet the waybill came from, as the carrier names
  // them; null unless the order is cash on delivery with such a waybill.
  readonly cabinetSender: string | null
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

  const [notes, invoices, nextNumber, payees, cabinetSender] = await Promise.all([
    deliveryNoteService.listForOrder(orderId),
    invoiceService.listForOrder(orderId),
    deliveryNoteService.nextNumber(),
    deliveryNoteService.payeeAccountsFor(order),
    cabinetSenderOf(order),
  ])
  const live = notes.find((note) => note.status === DeliveryNoteStatus.Issued)
  const invoice = invoices.find((entry) => entry.status === InvoiceStatus.Issued)

  return {
    orderId,
    canIssue: takesDeliveryNote(order.status),
    live: live ? summaryOf(live) : null,
    voided: notes.filter((note) => note.status === DeliveryNoteStatus.Void).map(summaryOf),
    prefill: invoice?.buyer ?? (await buyerOf(order)),
    payees: payees.map((account) => ({
      iban: account.iban,
      recipient: account.recipient,
      label: accountShortLabel(account),
    })),
    defaultPayeeIban:
      parseRequisitesSnapshot(order.bankRequisites)?.iban ??
      (cabinetSender ? (accountOfSender(cabinetSender, payees)?.iban ?? null) : null),
    cabinetSender,
    isPaid: order.paidAt !== null,
    nextNumber,
    defaultIssuedOn: formatDateIsoKyiv(now),
    buyerLink: new URL(`/order/${order.accessToken}/delivery-note/`, env.NEXT_PUBLIC_SITE_URL).href,
  }
}

async function cabinetSenderOf(order: OrderRow): Promise<string | null> {
  if (order.paymentRoute !== PaymentRoute.CashOnDelivery || !order.carrierAccountId) return null

  const cabinet = await carrierAccountRepository.findById(order.carrierAccountId)
  return cabinet?.senderName ?? null
}

// A partner's order goes to the partner's own customer, so the recipient is
// the buyer on a site order only.
async function buyerOf(order: OrderRow): Promise<InvoiceParty> {
  if (order.channel === SalesChannel.Dropship) return prefillOf(order.resellerId)

  return {
    name: order.shippingAddress.fullName,
    taxId: null,
    address: null,
    phone: order.shippingAddress.phone ?? null,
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
