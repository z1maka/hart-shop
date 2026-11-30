import { and, asc, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import { orderItems, orders, products, productVariants } from '@/db/schema'
import type { PackingSource } from '@/features/orders/model/notification-format'
import { AWAITING_HANDOVER_STATUSES } from '@/features/orders/model/unshipped-orders'
import { db } from '@/lib/db'

export type UnshippedOrderRow = {
  readonly id: string
  readonly orderNumber: string
  readonly createdAt: Date
  readonly trackingNumber: string | null
  readonly recipient: string
}

export type UnshippedPackingSource = PackingSource & {
  readonly orderId: string
}

export const unshippedOrderRepository = {
  // Oldest first: the longest wait leads the workshop's list.
  async listAwaitingHandover(limit: number): Promise<UnshippedOrderRow[]> {
    return db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        createdAt: orders.createdAt,
        trackingNumber: orders.trackingNumber,
        recipient: sql<string>`coalesce(${orders.shippingAddress} ->> 'fullName', '')`,
      })
      .from(orders)
      .where(
        and(
          inArray(orders.status, [...AWAITING_HANDOVER_STATUSES]),
          isNotNull(orders.trackingNumber),
        ),
      )
      .orderBy(asc(orders.createdAt))
      .limit(limit)
  },

  // The lines of all these orders at once, next to the product as it is now:
  // the workshop's name and the bought variant's colour and size.
  async findPackingSources(orderIds: readonly string[]): Promise<UnshippedPackingSource[]> {
    if (orderIds.length === 0) return []

    return db
      .select({
        orderId: orderItems.orderId,
        quantity: orderItems.quantity,
        productTitle: orderItems.productTitle,
        variantLabel: orderItems.variantLabel,
        packingTitle: products.packingTitle,
        shortTitle: products.shortTitle,
        color: sql<string | null>`${productVariants.options} ->> 'Color'`,
        size: sql<string | null>`${productVariants.options} ->> 'Size'`,
      })
      .from(orderItems)
      .leftJoin(productVariants, eq(productVariants.id, orderItems.variantId))
      .leftJoin(products, eq(products.id, productVariants.productId))
      .where(inArray(orderItems.orderId, [...orderIds]))
  },
}
