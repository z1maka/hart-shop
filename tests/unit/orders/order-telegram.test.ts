import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ContactPreference, PaymentRoute, TrafficSource } from '@/db/enums'
import type { OrderMailInput } from '@/features/orders/services/order-mail'

const mocks = vi.hoisted(() => ({
  sendTelegramMessage: vi.fn<(html: string, chatId: string) => Promise<void>>(),
}))

vi.mock('@/lib/env', () => ({ env: { TELEGRAM_CHAT_ID: 'orders-chat' } }))
vi.mock('@/lib/telegram', () => ({
  isTelegramConfigured: () => true,
  sendTelegramMessage: mocks.sendTelegramMessage,
  sendTelegramDocument: vi.fn(),
}))
vi.mock('@/features/orders/services/notification-log', () => ({
  deliverNotification: async (_id: string, _kind: string, send: () => Promise<void>) => {
    await send()
    return true
  },
  skipNotification: vi.fn(),
}))

const { orderTelegram } = await import('@/features/orders/services/order-telegram')

async function noticeFor(trafficSource: TrafficSource | null, trafficDetail: string | null) {
  const input = {
    order: {
      id: 'order-1',
      orderNumber: 'HART-2026-000001',
      totalCents: 290000,
      email: null,
      customerNote: null,
      contactPreference: ContactPreference.Call,
      paymentRoute: PaymentRoute.CashOnDelivery,
      paymentProvider: null,
      shippingAddress: { fullName: '—', phone: '+380000000000', line1: 'Відділення 1', city: '' },
      trafficSource,
      trafficDetail,
    },
    items: [],
    carrierName: 'Нова Пошта',
  } as unknown as OrderMailInput

  await orderTelegram.sendNewOrder(input)
  return mocks.sendTelegramMessage.mock.calls[0]?.[0].split('\n') ?? []
}

describe('orderTelegram.sendNewOrder', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each([
    [TrafficSource.GoogleAds, 'starlink', 'Источник: Google Ads · starlink'],
    [TrafficSource.Meta, 'Instagram', 'Источник: Meta (реклама) · Instagram'],
    [TrafficSource.Search, null, 'Источник: Поиск'],
    [null, null, 'Источник: Неизвестно'],
  ])('names the channel %s right under the payment', async (source, detail, expected) => {
    const lines = await noticeFor(source, detail)

    const payment = lines.findIndex((line) => line.startsWith('Оплата:'))
    expect(payment).toBeGreaterThan(0)
    expect(lines[payment + 1]).toBe(expected)
  })

  it('escapes a campaign name, so a link cannot break the message', async () => {
    const lines = await noticeFor(TrafficSource.Tagged, 'a<b>&c')

    expect(lines).toContain('Источник: Другая метка · a&lt;b&gt;&amp;c')
  })
})
