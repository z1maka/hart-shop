import { OrderStatus } from '@/db/enums'
import { packingItemLines, type PackingItem } from '@/features/orders/model/notification-format'
import { DISPLAY_TIME_ZONE, formatDateIsoKyiv } from '@/lib/datetime'
import { escapeHtml } from '@/lib/html'

// Not shipped yet: the waybill exists, the carrier has not taken the box.
// The same rows the orders list shows under «ТТН создана, ждут отправки» —
// the hourly tracking moves an order on to Shipped once the box is taken.
export const AWAITING_HANDOVER_STATUSES: readonly OrderStatus[] = [
  OrderStatus.Pending,
  OrderStatus.Paid,
  OrderStatus.Packed,
]

// The printable list in the admin: the orders page links to it, the digest too.
export const UNSHIPPED_SHEET_PATH = '/admin/orders/unshipped/'

export type UnshippedOrder = {
  readonly id: string
  readonly orderNumber: string
  readonly placedAt: Date
  readonly trackingNumber: string
  // The name on the label: the workshop finds the box by it (owner, 30.11.2026).
  readonly recipient: string
  readonly items: readonly PackingItem[]
}

const MS_PER_DAY = 86_400_000

// The shop stores no moment the waybill was issued, so the wait runs from the
// order: calendar days on Kyiv's clock, so last night's order has waited one
// day by morning.
export function waitingDays(placedAt: Date, now: Date): number {
  const placedDay = Date.parse(`${formatDateIsoKyiv(placedAt)}T00:00:00Z`)
  const today = Date.parse(`${formatDateIsoKyiv(now)}T00:00:00Z`)
  return Math.max(0, Math.round((today - placedDay) / MS_PER_DAY))
}

export function waitingLabel(days: number): string {
  return days === 0 ? 'сегодня' : `${days} дн.`
}

const DOTTED_DATE = new Intl.DateTimeFormat('ru-RU', {
  timeZone: DISPLAY_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const DOTTED_DATE_TIME = new Intl.DateTimeFormat('ru-RU', {
  timeZone: DISPLAY_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

// «26.11.2026» on the shop's clock, as the workshop's papers write dates.
export function dottedDay(value: Date): string {
  return DOTTED_DATE.format(value)
}

export function dottedDayTime(value: Date): string {
  return DOTTED_DATE_TIME.format(value)
}

// What goes in the box on one line, by the workshop's own names: a product's
// details after commas, products joined by «+» as in the packing chat.
export function packingItemsLabel(items: readonly PackingItem[]): string {
  return items.map((item) => packingItemLines(item).join(', ')).join(' + ')
}

export type UnshippedDigest = {
  readonly orders: readonly UnshippedOrder[]
  readonly now: Date
  // The printable list in the admin, for the workshop.
  readonly sheetUrl: string
}

// Telegram refuses a longer message; a long list ends in a count instead.
const TELEGRAM_TEXT_LIMIT = 4096
const BLOCK_SEPARATOR = '\n\n'

// The owner's morning digest (30.11.2026): the orders whose box is still with
// the workshop, oldest first, short enough to forward to the workshop as it is.
export function unshippedOrdersTelegramText({ orders, now, sheetUrl }: UnshippedDigest): string {
  const head = [
    `<b>Не отправлено заказов: ${orders.length}</b>`,
    'ТТН создана, а Новая Почта посылку ещё не приняла. Сначала самые давние.',
  ].join('\n')
  const blocks = orders.map((order) => orderBlock(order, now))
  // Room for the head and the longest closing the message can end with.
  const reserved =
    head.length + BLOCK_SEPARATOR.length + closingLines(sheetUrl, orders.length).length
  const shownCount = countFitting(blocks, TELEGRAM_TEXT_LIMIT - reserved)

  return [
    head,
    ...blocks.slice(0, shownCount),
    closingLines(sheetUrl, orders.length - shownCount),
  ].join(BLOCK_SEPARATOR)
}

function orderBlock(order: UnshippedOrder, now: Date): string {
  return [
    `<b>${escapeHtml(order.orderNumber)}</b> · от ${dottedDay(order.placedAt)}, ${waitingLabel(waitingDays(order.placedAt, now))}`,
    ...(order.recipient ? [escapeHtml(order.recipient)] : []),
    escapeHtml(packingItemsLabel(order.items)),
    `ТТН ${escapeHtml(order.trackingNumber)}`,
  ].join('\n')
}

function closingLines(sheetUrl: string, hiddenCount: number): string {
  return [
    ...(hiddenCount > 0 ? [`…и ещё ${hiddenCount} — в списке для цеха`] : []),
    `<a href="${escapeHtml(sheetUrl)}">Список для цеха (PDF)</a>`,
  ].join('\n')
}

// How many blocks, in order, fit into the budget, each with the separator
// in front of it.
function countFitting(blocks: readonly string[], budget: number): number {
  let used = 0
  let count = 0
  for (const block of blocks) {
    used += BLOCK_SEPARATOR.length + block.length
    if (used > budget) break
    count += 1
  }
  return count
}
