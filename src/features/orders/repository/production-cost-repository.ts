import { and, asc, eq } from 'drizzle-orm'
import { orderItems, orders } from '@/db/schema'
import { db } from '@/lib/db'
import { OrderNotFoundError } from '@/lib/errors'

// One order line with what sewing its unit cost the workshop. Kept apart
// from OrderItemRow, which also reaches the buyer's page.
export type ProductionCostLine = {
  readonly itemId: string
  readonly title: string
  readonly variantLabel: string
  readonly quantity: number
  // Null while the cost is not entered.
  readonly unitProductionCostCents: number | null
}

export type ProductionCostChange = {
  readonly itemId: string
  readonly unitProductionCostCents: number | null
}

export const productionCostRepository = {
  async findLines(orderId: string): Promise<ProductionCostLine[]> {
    return db
      .select({
        itemId: orderItems.id,
        title: orderItems.productTitle,
        variantLabel: orderItems.variantLabel,
        quantity: orderItems.quantity,
        unitProductionCostCents: orderItems.unitProductionCostCents,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId))
      .orderBy(asc(orderItems.createdAt), asc(orderItems.id))
  },

  // Under the order's row lock, as a settlement reads the lines under it: an
  // act is made with the costs before this save or after it, never between.
  // A line of another order, or one edited out meanwhile, refuses the save.
  async save(orderId: string, changes: readonly ProductionCostChange[]): Promise<void> {
    await db.transaction(async (tx) => {
      const [order] = await tx
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.id, orderId))
        .for('update')
        .limit(1)
      if (!order) throw new OrderNotFoundError(orderId)

      for (const change of changes) {
        const updated = await tx
          .update(orderItems)
          .set({ unitProductionCostCents: change.unitProductionCostCents })
          .where(and(eq(orderItems.id, change.itemId), eq(orderItems.orderId, orderId)))
          .returning({ id: orderItems.id })
        if (updated.length === 0) throw new OrderNotFoundError(orderId)
      }
    })
  },
}
