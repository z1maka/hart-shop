import { describe, expect, it } from 'vitest'
import { OrderStatus, PaymentRoute } from '@/db/enums'
import {
  allowedNextStatuses,
  canTransition,
  packsWithTrackingNumber,
  recordsPayment,
  voidsLiveDeliveryNote,
  voidsLiveInvoice,
} from '@/features/orders/model/status-flow'

describe('order status flow', () => {
  it('moves fulfilment forward', () => {
    expect(canTransition(OrderStatus.Pending, OrderStatus.Paid)).toBe(true)
    expect(canTransition(OrderStatus.Paid, OrderStatus.Packed)).toBe(true)
    expect(canTransition(OrderStatus.Packed, OrderStatus.Shipped)).toBe(true)
    expect(canTransition(OrderStatus.Shipped, OrderStatus.Delivered)).toBe(true)
  })

  it('never moves backwards or out of a terminal state', () => {
    expect(canTransition(OrderStatus.Shipped, OrderStatus.Packed)).toBe(false)
    expect(canTransition(OrderStatus.Delivered, OrderStatus.Pending)).toBe(false)
    expect(allowedNextStatuses(OrderStatus.Cancelled, PaymentRoute.Card)).toHaveLength(0)
    expect(allowedNextStatuses(OrderStatus.Refunded, PaymentRoute.Card)).toHaveLength(0)
  })

  it('reaches refund only from a paid state', () => {
    expect(canTransition(OrderStatus.Pending, OrderStatus.Refunded)).toBe(false)
    expect(canTransition(OrderStatus.Paid, OrderStatus.Refunded)).toBe(true)
    expect(canTransition(OrderStatus.Delivered, OrderStatus.Refunded)).toBe(true)
  })

  it('cancels unpaid and early-stage orders only', () => {
    expect(canTransition(OrderStatus.Pending, OrderStatus.Cancelled)).toBe(true)
    expect(canTransition(OrderStatus.Shipped, OrderStatus.Cancelled)).toBe(false)
  })

  it('never offers "paid" to a cash-on-delivery order', () => {
    expect(allowedNextStatuses(OrderStatus.Pending, PaymentRoute.CashOnDelivery)).toEqual([
      OrderStatus.Packed,
      OrderStatus.Cancelled,
    ])
    expect(allowedNextStatuses(OrderStatus.Pending, PaymentRoute.BankTransfer)).toContain(
      OrderStatus.Paid,
    )
  })

  it('records payment on explicit "paid", and on delivery for COD', () => {
    expect(recordsPayment(PaymentRoute.BankTransfer, OrderStatus.Paid)).toBe(true)
    expect(recordsPayment(PaymentRoute.BankTransfer, OrderStatus.Delivered)).toBe(false)
    expect(recordsPayment(PaymentRoute.CashOnDelivery, OrderStatus.Delivered)).toBe(true)
    expect(recordsPayment(PaymentRoute.CashOnDelivery, OrderStatus.Shipped)).toBe(false)
  })

  it('voids the delivery note of goods that never left', () => {
    expect(voidsLiveDeliveryNote(OrderStatus.Paid, OrderStatus.Cancelled)).toBe(true)
    expect(voidsLiveDeliveryNote(OrderStatus.Packed, OrderStatus.Refunded)).toBe(true)
    expect(voidsLiveDeliveryNote(OrderStatus.Delivered, OrderStatus.Refunded)).toBe(false)
    expect(voidsLiveDeliveryNote(OrderStatus.Packed, OrderStatus.Shipped)).toBe(false)
  })

  it('voids the invoice of an order cancelled before it was paid', () => {
    expect(voidsLiveInvoice(OrderStatus.Cancelled, null)).toBe(true)
    expect(voidsLiveInvoice(OrderStatus.Cancelled, new Date('2026-11-05T10:00:00Z'))).toBe(false)
    expect(voidsLiveInvoice(OrderStatus.Refunded, null)).toBe(false)
  })
})

describe('packsWithTrackingNumber', () => {
  const NUMBER = '20451580187212'
  const paidTransfer = { status: OrderStatus.Paid, paymentRoute: PaymentRoute.BankTransfer }

  it('packs an order due to ship the moment its waybill number is saved', () => {
    expect(packsWithTrackingNumber(paidTransfer, NUMBER)).toBe(true)
    expect(
      packsWithTrackingNumber(
        { status: OrderStatus.Pending, paymentRoute: PaymentRoute.CashOnDelivery },
        NUMBER,
      ),
    ).toBe(true)
  })

  it('keeps an unpaid transfer order waiting for its money', () => {
    expect(packsWithTrackingNumber({ ...paidTransfer, status: OrderStatus.Pending }, NUMBER)).toBe(
      false,
    )
  })

  it('leaves an order already packed, sent or closed where it is', () => {
    expect(packsWithTrackingNumber({ ...paidTransfer, status: OrderStatus.Packed }, NUMBER)).toBe(
      false,
    )
    expect(packsWithTrackingNumber({ ...paidTransfer, status: OrderStatus.Shipped }, NUMBER)).toBe(
      false,
    )
    expect(
      packsWithTrackingNumber({ ...paidTransfer, status: OrderStatus.Cancelled }, NUMBER),
    ).toBe(false)
  })

  it('does not pack on a number wiped from the order', () => {
    expect(packsWithTrackingNumber(paidTransfer, null)).toBe(false)
  })
})
