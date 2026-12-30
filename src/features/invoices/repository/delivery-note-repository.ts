import { and, desc, eq, max } from 'drizzle-orm'
import { DeliveryNoteStatus } from '@/db/enums'
import { deliveryNotes, orders } from '@/db/schema'
import { takesDeliveryNote } from '@/features/invoices/model/delivery-note'
import {
  invoiceTotalCents,
  type InvoiceLineSnapshot,
  type InvoiceParty,
  type InvoiceSeller,
} from '@/features/invoices/model/invoice'
import {
  orderLineSnapshots,
  type Transaction,
} from '@/features/invoices/repository/invoice-repository'
import { db } from '@/lib/db'
import {
  DeliveryNoteNotIssuableError,
  DeliveryNoteNumberTakenError,
  OrderNotFoundError,
} from '@/lib/errors'

export type DeliveryNoteRow = {
  readonly id: string
  readonly number: number
  readonly orderId: string
  readonly status: DeliveryNoteStatus
  readonly issuedOn: string
  readonly buyer: InvoiceParty
  readonly seller: InvoiceSeller
  readonly lines: readonly InvoiceLineSnapshot[]
  readonly totalCents: number
  readonly basis: string | null
  readonly createdAt: Date
}

const DELIVERY_NOTE_COLUMNS = {
  id: deliveryNotes.id,
  number: deliveryNotes.number,
  orderId: deliveryNotes.orderId,
  status: deliveryNotes.status,
  issuedOn: deliveryNotes.issuedOn,
  buyer: deliveryNotes.buyer,
  seller: deliveryNotes.seller,
  lines: deliveryNotes.lines,
  totalCents: deliveryNotes.totalCents,
  basis: deliveryNotes.basis,
  createdAt: deliveryNotes.createdAt,
}

// An order gets a few notes at most, voided ones included.
const ORDER_NOTES_MAX_ROWS = 50

export type DeliveryNoteIssue = {
  readonly orderId: string
  readonly number: number
  readonly issuedOn: string
  readonly buyer: InvoiceParty
  readonly seller: InvoiceSeller
  readonly basis: string | null
}

export const deliveryNoteRepository = {
  // Under the order's row lock, as the invoice is issued: a line edit waits
  // for the note or the note for the edit.
  async issue(issue: DeliveryNoteIssue): Promise<DeliveryNoteRow> {
    return db.transaction(async (tx) => {
      await lockIssuableOrder(tx, issue.orderId)
      const lines = await orderLineSnapshots(tx, issue.orderId)

      const [row] = await tx
        .insert(deliveryNotes)
        .values({
          ...issue,
          status: DeliveryNoteStatus.Issued,
          lines,
          totalCents: invoiceTotalCents(lines),
        })
        .onConflictDoNothing({ target: deliveryNotes.number })
        .returning(DELIVERY_NOTE_COLUMNS)
      if (!row) throw new DeliveryNoteNumberTakenError(issue.number)
      return row
    })
  },

  async voidIssued(noteId: string): Promise<DeliveryNoteRow | null> {
    const [row] = await db
      .update(deliveryNotes)
      .set({ status: DeliveryNoteStatus.Void })
      .where(and(eq(deliveryNotes.id, noteId), eq(deliveryNotes.status, DeliveryNoteStatus.Issued)))
      .returning(DELIVERY_NOTE_COLUMNS)
    return row ?? null
  },

  // Newest first: the live one, if any, then the voided history.
  async findForOrder(orderId: string): Promise<DeliveryNoteRow[]> {
    return db
      .select(DELIVERY_NOTE_COLUMNS)
      .from(deliveryNotes)
      .where(eq(deliveryNotes.orderId, orderId))
      .orderBy(desc(deliveryNotes.createdAt))
      .limit(ORDER_NOTES_MAX_ROWS)
  },

  // Voided notes count: their numbers are not given out again.
  async highestNumber(): Promise<number | null> {
    const [row] = await db.select({ value: max(deliveryNotes.number) }).from(deliveryNotes)
    return row?.value ?? null
  },
}

async function lockIssuableOrder(tx: Transaction, orderId: string): Promise<void> {
  const [order] = await tx
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .for('update')
    .limit(1)
  if (!order) throw new OrderNotFoundError(orderId)

  if (!takesDeliveryNote(order.status)) throw new DeliveryNoteNotIssuableError(orderId, 'closed')

  const [live] = await tx
    .select({ id: deliveryNotes.id })
    .from(deliveryNotes)
    .where(
      and(eq(deliveryNotes.orderId, orderId), eq(deliveryNotes.status, DeliveryNoteStatus.Issued)),
    )
    .limit(1)
  if (live) throw new DeliveryNoteNotIssuableError(orderId, 'already_issued')
}
