import { COMPANY } from '@/config/company'
import { parseRequisitesSnapshot, type BankAccountDraft } from '@/config/requisites'
import { InvoiceStatus } from '@/db/enums'
import { bankAccountService, requisitesView } from '@/features/billing'
import {
  deliveryNoteBasis,
  nextDeliveryNoteNumber,
  payeeAccounts,
} from '@/features/invoices/model/delivery-note'
import {
  invoiceOrderReference,
  type InvoiceParty,
  type InvoiceSeller,
} from '@/features/invoices/model/invoice'
import {
  deliveryNoteRepository,
  type DeliveryNoteRow,
} from '@/features/invoices/repository/delivery-note-repository'
import { invoiceService } from '@/features/invoices/services/invoice-service'
import { orderRepository, type OrderRow } from '@/features/orders'
import {
  BankAccountNotFoundError,
  DeliveryNoteNotFoundError,
  OrderNotFoundError,
} from '@/lib/errors'
import { logger } from '@/lib/logger'

export type DeliveryNoteRequest = {
  readonly number: number
  // «2026-12-30», on the shop's clock.
  readonly issuedOn: string
  readonly buyer: InvoiceParty
  // The account the money came to; its holder is the seller on the note.
  readonly payeeIban: string
}

export const deliveryNoteService = {
  // Copies the order as it stands. The seller is whoever was paid (owner,
  // 30.12.2026), even when the invoice named another ФОП.
  async issue(orderId: string, request: DeliveryNoteRequest): Promise<DeliveryNoteRow> {
    const order = await orderRepository.findById(orderId)
    if (!order) throw new OrderNotFoundError(orderId)

    const accounts = await this.payeeAccountsFor(order)
    const payee = accounts.find((account) => account.iban === request.payeeIban)
    if (!payee) throw new BankAccountNotFoundError(request.payeeIban)

    const invoices = await invoiceService.listForOrder(orderId)
    const invoice = invoices.find((entry) => entry.status === InvoiceStatus.Issued) ?? null

    const note = await deliveryNoteRepository.issue({
      orderId,
      number: request.number,
      issuedOn: request.issuedOn,
      buyer: request.buyer,
      seller: sellerFrom(payee),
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

  async payeeAccountsFor(order: OrderRow): Promise<BankAccountDraft[]> {
    return payeeAccounts(
      parseRequisitesSnapshot(order.bankRequisites),
      await bankAccountService.list(),
    )
  },

  async nextNumber(): Promise<number> {
    return nextDeliveryNoteNumber(await deliveryNoteRepository.highestNumber())
  },
}

// Every ФОП of the shop is at the one address and on the single tax without VAT
// (owner, 30.12.2026).
function sellerFrom(account: BankAccountDraft): InvoiceSeller {
  const requisites = requisitesView(account)
  return {
    name: requisites.recipient,
    taxId: requisites.taxId,
    addressLines: [...COMPANY.addressLines],
    phone: COMPANY.phone,
    email: COMPANY.email,
    iban: requisites.iban,
    bankName: requisites.bankName,
    bankEdrpou: requisites.bankEdrpou,
    mfo: requisites.mfo,
  }
}
