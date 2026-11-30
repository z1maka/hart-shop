import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  listAwaitingHandover: vi.fn(),
  findPackingSources: vi.fn(),
  sendUnshippedOrders: vi.fn(),
}))

vi.mock('@/features/orders/repository/unshipped-order-repository', () => ({
  unshippedOrderRepository: {
    listAwaitingHandover: mocks.listAwaitingHandover,
    findPackingSources: mocks.findPackingSources,
  },
}))
vi.mock('@/features/orders/services/order-telegram', () => ({
  orderTelegram: { sendUnshippedOrders: mocks.sendUnshippedOrders },
}))
vi.mock('@/lib/urls', () => ({ adminUrl: (path: string) => `https://hart-shop.com${path}` }))
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }))

import { unshippedOrdersService } from '@/features/orders/services/unshipped-orders-service'

const NOW = new Date('2026-11-30T07:30:00Z')

function source(orderId: string, packingTitle: string) {
  return {
    orderId,
    quantity: 1,
    productTitle: 'Чохол для Starlink',
    variantLabel: 'Мультикам',
    packingTitle,
    shortTitle: null,
    color: 'Мультикам',
    size: null,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('unshippedOrdersService.list', () => {
  it('reads every order line in one query and gives each order its own items', async () => {
    mocks.listAwaitingHandover.mockResolvedValue([
      {
        id: 'a',
        orderNumber: 'HART-1',
        createdAt: NOW,
        trackingNumber: '204501',
        recipient: 'Коваленко Олена',
      },
      {
        id: 'b',
        orderNumber: 'HART-2',
        createdAt: NOW,
        trackingNumber: '204502',
        recipient: 'Шевчук Ігор',
      },
    ])
    mocks.findPackingSources.mockResolvedValue([
      source('b', 'Пончо'),
      source('a', 'Чохол Mini (Конверт)'),
      source('b', 'Тент'),
    ])

    const { orders, isCapped } = await unshippedOrdersService.list()

    expect(mocks.findPackingSources).toHaveBeenCalledTimes(1)
    expect(mocks.findPackingSources).toHaveBeenCalledWith(['a', 'b'])
    expect(orders.map((order) => order.items.map((item) => item.name))).toEqual([
      ['Чохол Mini (Конверт)'],
      ['Пончо', 'Тент'],
    ])
    expect(isCapped).toBe(false)
  })
})

describe('unshippedOrdersService.remindOwner', () => {
  it('stays silent when nothing waits', async () => {
    mocks.listAwaitingHandover.mockResolvedValue([])
    mocks.findPackingSources.mockResolvedValue([])

    await expect(unshippedOrdersService.remindOwner(NOW)).resolves.toBe(0)
    expect(mocks.sendUnshippedOrders).not.toHaveBeenCalled()
  })

  it('sends the digest with the link to the printable list', async () => {
    mocks.listAwaitingHandover.mockResolvedValue([
      {
        id: 'a',
        orderNumber: 'HART-1',
        createdAt: NOW,
        trackingNumber: '204501',
        recipient: 'Коваленко Олена',
      },
    ])
    mocks.findPackingSources.mockResolvedValue([source('a', 'Чохол Mini (Конверт)')])
    mocks.sendUnshippedOrders.mockResolvedValue(true)

    await expect(unshippedOrdersService.remindOwner(NOW)).resolves.toBe(1)
    const [text] = mocks.sendUnshippedOrders.mock.calls[0] ?? []
    expect(text).toContain('Не отправлено заказов: 1')
    expect(text).toContain('https://hart-shop.com/admin/orders/unshipped/')
  })

  it('reports nothing sent when the chat is not configured', async () => {
    mocks.listAwaitingHandover.mockResolvedValue([
      {
        id: 'a',
        orderNumber: 'HART-1',
        createdAt: NOW,
        trackingNumber: '204501',
        recipient: 'Коваленко Олена',
      },
    ])
    mocks.findPackingSources.mockResolvedValue([])
    mocks.sendUnshippedOrders.mockResolvedValue(false)

    await expect(unshippedOrdersService.remindOwner(NOW)).resolves.toBe(0)
  })
})
