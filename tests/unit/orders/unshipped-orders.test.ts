import { describe, expect, it } from 'vitest'
import type { PackingItem } from '@/features/orders/model/notification-format'
import {
  dottedDay,
  packingItemsLabel,
  unshippedOrdersTelegramText,
  waitingDays,
  waitingLabel,
  type UnshippedOrder,
} from '@/features/orders/model/unshipped-orders'

const SHEET_URL = 'https://hart-shop.com/admin/orders/unshipped/'

function packing(overrides: Partial<PackingItem> = {}): PackingItem {
  return { name: 'Чохол Mini (Конверт)', color: 'мультикам', size: null, quantity: 1, ...overrides }
}

function unshipped(overrides: Partial<UnshippedOrder> = {}): UnshippedOrder {
  return {
    id: 'order-1',
    orderNumber: 'HART-2026-000175',
    placedAt: new Date('2026-11-26T08:29:00Z'),
    trackingNumber: '20451300000001',
    recipient: 'Коваленко Олена',
    items: [packing()],
    ...overrides,
  }
}

describe('waitingDays', () => {
  const now = new Date('2026-11-30T07:30:00Z')

  it('counts calendar days on Kyiv clock, not 24-hour spans', () => {
    // 23:10 in Kyiv on the 29th is still yesterday at 09:30 on the 30th.
    expect(waitingDays(new Date('2026-11-29T21:10:00Z'), now)).toBe(1)
    expect(waitingDays(new Date('2026-11-26T08:29:00Z'), now)).toBe(4)
  })

  it('reads an order placed after UTC midnight but before Kyiv midnight as the earlier day', () => {
    // 01:30 Kyiv on the 30th is 23:30 UTC on the 29th: today, not yesterday.
    expect(waitingDays(new Date('2026-11-29T23:30:00Z'), now)).toBe(0)
  })

  it('never goes negative', () => {
    expect(waitingDays(new Date('2026-12-01T10:00:00Z'), now)).toBe(0)
  })

  it('keeps whole days across the autumn clock change', () => {
    expect(waitingDays(new Date('2026-10-24T10:00:00Z'), new Date('2026-10-26T10:00:00Z'))).toBe(2)
  })
})

describe('labels', () => {
  it('says today for a fresh order and days otherwise', () => {
    expect(waitingLabel(0)).toBe('сегодня')
    expect(waitingLabel(4)).toBe('4 дн.')
  })

  it('writes the day on Kyiv clock with dots', () => {
    expect(dottedDay(new Date('2026-11-29T23:30:00Z'))).toBe('30.11.2026')
  })

  it('names products by the workshop names, joined by a plus', () => {
    const label = packingItemsLabel([
      packing(),
      packing({ name: 'Пончо 3 шари', color: null, size: 'L', quantity: 2 }),
    ])
    expect(label).toBe('Чохол Mini (Конверт), Цвет мультикам + Пончо 3 шари, Размер L, 2 шт')
  })
})

describe('unshippedOrdersTelegramText', () => {
  const now = new Date('2026-11-30T07:30:00Z')

  it('heads with the count and lists each order with its waybill and wait', () => {
    const text = unshippedOrdersTelegramText({
      orders: [unshipped(), unshipped({ id: 'order-2', orderNumber: 'HART-2026-000203' })],
      now,
      sheetUrl: SHEET_URL,
    })

    expect(text).toContain('<b>Не отправлено заказов: 2</b>')
    expect(text).toContain('<b>HART-2026-000175</b> · от 26.11.2026, 4 дн.')
    expect(text).toContain('Коваленко Олена')
    expect(text).toContain('Чохол Mini (Конверт), Цвет мультикам')
    expect(text).toContain('ТТН 20451300000001')
    expect(text).toContain(`<a href="${SHEET_URL}">Список для цеха (PDF)</a>`)
    expect(text).not.toContain('и ещё')
  })

  it('keeps the given order: the oldest first', () => {
    const text = unshippedOrdersTelegramText({
      orders: [unshipped(), unshipped({ id: 'order-2', orderNumber: 'HART-2026-000203' })],
      now,
      sheetUrl: SHEET_URL,
    })
    expect(text.indexOf('HART-2026-000175')).toBeLessThan(text.indexOf('HART-2026-000203'))
  })

  it('escapes product names', () => {
    const text = unshippedOrdersTelegramText({
      orders: [unshipped({ items: [packing({ name: 'Тент <3x4> & кріплення' })] })],
      now,
      sheetUrl: SHEET_URL,
    })
    expect(text).toContain('Тент &lt;3x4&gt; &amp; кріплення')
  })

  it('stays within Telegram limit and counts the orders left out', () => {
    const orders = Array.from({ length: 120 }, (_, index) =>
      unshipped({
        id: `order-${index}`,
        orderNumber: `HART-2026-${String(index).padStart(6, '0')}`,
      }),
    )
    const text = unshippedOrdersTelegramText({ orders, now, sheetUrl: SHEET_URL })
    const shown = (text.match(/ТТН 2045/g) ?? []).length

    expect(text.length).toBeLessThanOrEqual(4096)
    expect(shown).toBeGreaterThan(0)
    expect(shown).toBeLessThan(120)
    expect(text).toContain(`…и ещё ${120 - shown} — в списке для цеха`)
    expect(text).toContain('<b>Не отправлено заказов: 120</b>')
  })
})
