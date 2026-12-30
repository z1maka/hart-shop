import { OrderStatus, PaymentRoute } from '@/db/enums'

// Fulfilment moves forward only; money-back states are reachable from any
// paid state, and terminal states accept nothing. A cash-on-delivery order is
// packed and shipped while still unpaid — the carrier collects the money — so
// Pending can move straight to Packed.
const ALLOWED: Record<OrderStatus, readonly OrderStatus[]> = {
  [OrderStatus.Pending]: [OrderStatus.Paid, OrderStatus.Packed, OrderStatus.Cancelled],
  [OrderStatus.Paid]: [OrderStatus.Packed, OrderStatus.Cancelled, OrderStatus.Refunded],
  [OrderStatus.Packed]: [OrderStatus.Shipped, OrderStatus.Cancelled, OrderStatus.Refunded],
  [OrderStatus.Shipped]: [OrderStatus.Delivered, OrderStatus.Refunded],
  [OrderStatus.Delivered]: [OrderStatus.Refunded],
  [OrderStatus.Cancelled]: [],
  [OrderStatus.Refunded]: [],
}

export function allowedNextStatuses(
  from: OrderStatus,
  route: PaymentRoute,
): readonly OrderStatus[] {
  // A COD order cannot be paid ahead of delivery — the carrier collects the
  // money at handover, so "Paid" is not a choice the admin can make.
  if (route === PaymentRoute.CashOnDelivery) {
    return ALLOWED[from].filter((next) => next !== OrderStatus.Paid)
  }

  return ALLOWED[from]
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED[from].includes(to)
}

// A waybill number on an order due to ship means the box is closed, as a
// waybill written here does: the order is packed, and the hourly parcel
// check takes it on to Shipped and Delivered. An unpaid card or transfer
// order keeps waiting for its money — packing it would skip the payment.
export function packsWithTrackingNumber(
  order: { readonly status: OrderStatus; readonly paymentRoute: string },
  trackingNumber: string | null,
): boolean {
  if (trackingNumber === null || !canTransition(order.status, OrderStatus.Packed)) return false
  return order.status !== OrderStatus.Pending || order.paymentRoute === PaymentRoute.CashOnDelivery
}

// A cancelled order asks for no money: the invoice it was sent goes void with
// it. Once the transfer has come in, the invoice is the record of that
// payment and stays as it is.
export function voidsLiveInvoice(next: OrderStatus, paidAt: Date | null): boolean {
  return next === OrderStatus.Cancelled && paidAt === null
}

// Goods that never left the shop were not handed over, so an order cancelled,
// or refunded before it shipped, takes its delivery note with it. A parcel
// that came back later was handed over once, and that note stays.
export function voidsLiveDeliveryNote(from: OrderStatus, next: OrderStatus): boolean {
  if (next === OrderStatus.Cancelled) return true

  return next === OrderStatus.Refunded && (from === OrderStatus.Paid || from === OrderStatus.Packed)
}

// COD money changes hands at the door: reaching Delivered is the payment.
// Every other route records payment only on an explicit move to Paid.
export function recordsPayment(route: PaymentRoute, next: OrderStatus): boolean {
  if (next === OrderStatus.Paid) return true

  return route === PaymentRoute.CashOnDelivery && next === OrderStatus.Delivered
}
