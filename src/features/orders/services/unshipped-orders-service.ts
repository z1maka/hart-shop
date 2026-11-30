import { toPackingItem, type PackingItem } from '@/features/orders/model/notification-format'
import {
  UNSHIPPED_SHEET_PATH,
  unshippedOrdersTelegramText,
  type UnshippedOrder,
} from '@/features/orders/model/unshipped-orders'
import {
  unshippedOrderRepository,
  type UnshippedOrderRow,
  type UnshippedPackingSource,
} from '@/features/orders/repository/unshipped-order-repository'
import { orderTelegram } from '@/features/orders/services/order-telegram'
import { logger } from '@/lib/logger'
import { adminUrl } from '@/lib/urls'

// A day's backlog is a dozen boxes; the cap only bounds a runaway list.
const UNSHIPPED_LIST_LIMIT = 200

export type UnshippedOrderList = {
  readonly orders: readonly UnshippedOrder[]
  // The cap was reached: more may be waiting than the list shows.
  readonly isCapped: boolean
}

export const unshippedOrdersService = {
  list: listUnshippedOrders,

  // The owner's morning digest (30.11.2026) in the orders chat, to forward
  // to the workshop; a morning with nothing waiting stays silent.
  async remindOwner(now: Date): Promise<number> {
    const { orders } = await listUnshippedOrders()
    if (orders.length === 0) return 0

    const text = unshippedOrdersTelegramText({
      orders,
      now,
      sheetUrl: adminUrl(UNSHIPPED_SHEET_PATH),
    })
    const isSent = await orderTelegram.sendUnshippedOrders(text)
    if (!isSent) return 0

    logger.info('Unshipped orders reported', { count: orders.length })
    return orders.length
  },
}

async function listUnshippedOrders(): Promise<UnshippedOrderList> {
  const rows = await unshippedOrderRepository.listAwaitingHandover(UNSHIPPED_LIST_LIMIT)
  const sources = await unshippedOrderRepository.findPackingSources(rows.map((row) => row.id))
  const itemsByOrder = groupByOrder(sources)

  return {
    orders: rows.flatMap((row) => withItems(row, itemsByOrder.get(row.id) ?? [])),
    isCapped: rows.length >= UNSHIPPED_LIST_LIMIT,
  }
}

function groupByOrder(
  sources: readonly UnshippedPackingSource[],
): ReadonlyMap<string, readonly PackingItem[]> {
  const grouped = new Map<string, PackingItem[]>()
  for (const source of sources) {
    const items = grouped.get(source.orderId) ?? []
    grouped.set(source.orderId, [...items, toPackingItem(source)])
  }
  return grouped
}

// The query keeps only rows with a waybill; the guard narrows the type.
function withItems(row: UnshippedOrderRow, items: readonly PackingItem[]): UnshippedOrder[] {
  if (row.trackingNumber === null) return []

  return [
    {
      id: row.id,
      orderNumber: row.orderNumber,
      placedAt: row.createdAt,
      trackingNumber: row.trackingNumber,
      recipient: row.recipient,
      items,
    },
  ]
}
