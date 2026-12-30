import { COMPANY } from '@/config/company'
import { InvoiceStatus } from '@/db/enums'
import { dottedDate, invoiceOrderReference, signatoryOf } from '@/features/invoices/model/invoice'
import type { InvoiceRow } from '@/features/invoices/repository/invoice-repository'
import {
  buyerViewOf,
  hryvni,
  lineViewsOf,
  longDay,
  sellerViewOf,
  type BuyerView,
  type DocumentLineView,
  type SellerView,
} from '@/features/invoices/queries/document-format'
import { invoiceService } from '@/features/invoices/services/invoice-service'
import { orderRepository, type OrderRow } from '@/features/orders'
import { amountInWords } from '@/lib/amount-in-words'

export type InvoiceDocumentView = {
  readonly orderId: string
  readonly orderNumber: string
  readonly number: number
  readonly isVoid: boolean
  readonly issuedOnLong: string
  readonly orderReference: string | null
  readonly seller: SellerView
  readonly buyer: BuyerView
  readonly lines: readonly DocumentLineView[]
  readonly totalLabel: string
  readonly totalInWords: string
  readonly paymentPurpose: string
  readonly validUntil: string
  readonly signatory: string
  readonly site: string
}

// The admin only: the caller checks the session. The live invoice, or —
// when there is none — the newest voided one, marked so.
export async function getInvoiceDocument(orderId: string): Promise<InvoiceDocumentView | null> {
  const [order, invoices] = await Promise.all([
    orderRepository.findById(orderId),
    invoiceService.listForOrder(orderId),
  ])
  const invoice = invoices.find((entry) => entry.status === InvoiceStatus.Issued) ?? invoices.at(0)
  if (!order || !invoice) return null

  return documentOf(order, invoice)
}

// The buyer's copy, reached by the order's secret link without signing in:
// the live invoice only, so a voided one is never sent on.
export async function getBuyerInvoiceDocument(
  accessToken: string,
): Promise<InvoiceDocumentView | null> {
  const order = await orderRepository.findByAccessToken(accessToken)
  if (!order) return null

  const invoices = await invoiceService.listForOrder(order.id)
  const live = invoices.find((entry) => entry.status === InvoiceStatus.Issued)
  return live ? documentOf(order, live) : null
}

function documentOf(order: OrderRow, invoice: InvoiceRow): InvoiceDocumentView {
  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    number: invoice.number,
    isVoid: invoice.status === InvoiceStatus.Void,
    issuedOnLong: longDay(invoice.issuedOn),
    orderReference: invoiceOrderReference(order),
    seller: sellerViewOf(invoice.seller),
    buyer: buyerViewOf(invoice.buyer),
    lines: lineViewsOf(invoice.lines),
    totalLabel: hryvni(invoice.totalCents),
    totalInWords: amountInWords(invoice.totalCents),
    paymentPurpose: invoice.paymentPurpose,
    validUntil: dottedDate(invoice.validUntil),
    signatory: signatoryOf(invoice.seller.name),
    site: COMPANY.site,
  }
}
