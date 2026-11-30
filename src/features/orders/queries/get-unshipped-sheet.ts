import {
  dottedDay,
  dottedDayTime,
  packingItemsLabel,
  waitingDays,
  waitingLabel,
} from '@/features/orders/model/unshipped-orders'
import { unshippedOrdersService } from '@/features/orders/services/unshipped-orders-service'

export type UnshippedSheetRow = {
  readonly id: string
  readonly orderNumber: string
  readonly recipient: string
  readonly itemsLabel: string
  readonly trackingNumber: string
  readonly placedOnLabel: string
  readonly waitingLabel: string
}

export type UnshippedSheetView = {
  // When the list was taken: the workshop reads it against that moment.
  readonly takenAtLabel: string
  readonly rows: readonly UnshippedSheetRow[]
  readonly isCapped: boolean
}

// The list the workshop gets on paper. Admin reads are never cached: it is
// the state of the parcels right now.
export async function getUnshippedSheet(): Promise<UnshippedSheetView> {
  const { orders, isCapped } = await unshippedOrdersService.list()
  const now = new Date()

  return {
    takenAtLabel: dottedDayTime(now),
    rows: orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      recipient: order.recipient,
      itemsLabel: packingItemsLabel(order.items),
      trackingNumber: order.trackingNumber,
      placedOnLabel: dottedDay(order.placedAt),
      waitingLabel: waitingLabel(waitingDays(order.placedAt, now)),
    })),
    isCapped,
  }
}
