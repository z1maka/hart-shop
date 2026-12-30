import { COMPANY } from '@/config/company'
import { DeliveryNoteStatus } from '@/db/enums'
import { signatoryOf } from '@/features/invoices/model/invoice'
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
import type { DeliveryNoteRow } from '@/features/invoices/repository/delivery-note-repository'
import { deliveryNoteService } from '@/features/invoices/services/delivery-note-service'
import { orderRepository, type OrderRow } from '@/features/orders'
import { amountInWords } from '@/lib/amount-in-words'

export type DeliveryNoteDocumentView = {
  readonly orderId: string
  readonly orderNumber: string
  readonly number: number
  readonly isVoid: boolean
  readonly issuedOnLong: string
  readonly basis: string | null
  readonly seller: SellerView
  readonly buyer: BuyerView
  readonly lines: readonly DocumentLineView[]
  readonly totalLabel: string
  readonly totalInWords: string
  readonly signatory: string
  readonly site: string
}

// The admin only: the caller checks the session. The live note, or — when
// there is none — the newest voided one, marked so.
export async function getDeliveryNoteDocument(
  orderId: string,
): Promise<DeliveryNoteDocumentView | null> {
  const [order, notes] = await Promise.all([
    orderRepository.findById(orderId),
    deliveryNoteService.listForOrder(orderId),
  ])
  const note = notes.find((entry) => entry.status === DeliveryNoteStatus.Issued) ?? notes.at(0)
  if (!order || !note) return null

  return documentOf(order, note)
}

// The buyer's copy, reached by the order's secret link: the live note only.
export async function getBuyerDeliveryNoteDocument(
  accessToken: string,
): Promise<DeliveryNoteDocumentView | null> {
  const order = await orderRepository.findByAccessToken(accessToken)
  if (!order) return null

  const notes = await deliveryNoteService.listForOrder(order.id)
  const live = notes.find((entry) => entry.status === DeliveryNoteStatus.Issued)
  return live ? documentOf(order, live) : null
}

function documentOf(order: OrderRow, note: DeliveryNoteRow): DeliveryNoteDocumentView {
  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    number: note.number,
    isVoid: note.status === DeliveryNoteStatus.Void,
    issuedOnLong: longDay(note.issuedOn),
    basis: note.basis,
    seller: sellerViewOf(note.seller),
    buyer: buyerViewOf(note.buyer),
    lines: lineViewsOf(note.lines),
    totalLabel: hryvni(note.totalCents),
    totalInWords: amountInWords(note.totalCents),
    signatory: signatoryOf(note.seller.name),
    site: COMPANY.site,
  }
}
