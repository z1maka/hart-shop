import { InvoiceStatus } from '@/db/enums'
import { deliveryNoteBasis, nextDeliveryNoteNumber } from '@/features/invoices/model/delivery-note'
import { invoiceOrderReference, type InvoiceParty } from '@/features/invoices/model/invoice'
import {
  deliveryNoteRepository,
  type DeliveryNoteRow,
} from '@/features/invoices/repository/delivery-note-repository'
import { invoiceService, sellerOf } from '@/features/invoices/services/invoice-service'
import { orderRepository } from '@/features/orders'
import { DeliveryNoteNotFoundError, OrderNotFoundError } from '@/lib/errors'
import { logger } from '@/lib/logger'

export type DeliveryNoteRequest = {
  readonly number: number
  // «2026-12-30», on the shop's clock.
  readonly issuedOn: string
  readonly buyer: InvoiceParty
}

export const deliveryNoteService = {
  // Copies the order as it stands. With a live invoice the seller is the one
  // printed on it, so the two papers never disagree.
  async issue(orderId: string, request: DeliveryNoteRequest): Promise<DeliveryNoteRow> {
    const order = await orderRepository.findById(orderId)
    if (!order) throw new OrderNotFoundError(orderId)

    const invoices = await invoiceService.listForOrder(orderId)
    const invoice = invoices.find((entry) => entry.status === InvoiceStatus.Issued) ?? null

    const note = await deliveryNoteRepository.issue({
      orderId,
      ...request,
      seller: invoice?.seller ?? (await sellerOf(order)),
      basis: deliveryNoteBasis({ invoice, orderReference: invoiceOrderReference(order) }),
    })

    logger.info('Delivery note issued', { orderId, number: note.number })
    return note
  },

  async void(noteId: string): Promise<DeliveryNoteRow> {
    const note = await deliveryNoteRepository.voidIssued(noteId)
    if (!note) throw new DeliveryNoteNotFoundError(noteId)

    logger.info('Delivery note voided', { orderId: note.orderId, number: note.number })
    return note
  },

  async listForOrder(orderId: string): Promise<DeliveryNoteRow[]> {
    return deliveryNoteRepository.findForOrder(orderId)
  },

  async nextNumber(): Promise<number> {
    return nextDeliveryNoteNumber(await deliveryNoteRepository.highestNumber())
  },
}
