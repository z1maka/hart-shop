import { bankMfo, paymentPurpose, type BankRequisites } from '@/config/requisites'
import { SizeAxis, sizeAxisOf } from '@/config/variant-size'
import { Carrier, PaymentRoute } from '@/db/enums'
import { cardProviderName } from '@/features/orders/model/payment-method'
import type { OrderItemRow } from '@/features/orders/repository/order-repository'
import { escapeHtml } from '@/lib/html'
import { groupIban } from '@/lib/iban'
import { createMoney, Currency, formatMoney } from '@/lib/money'

// Internal notifications (shop mail, Telegram) follow the admin language —
// Russian, the same person who reads the admin panel.
export const PAYMENT_ROUTE_RU: Record<PaymentRoute, string> = {
  [PaymentRoute.CashOnDelivery]: 'наложенный платеж',
  [PaymentRoute.Card]: 'оплата картой',
  [PaymentRoute.BankTransfer]: 'на IBAN по реквизитам — ждём перевод на счёт',
}

// A card order is announced once the acquirer has confirmed it, so its line
// names the acquirer; a transfer is announced unpaid and must be checked in
// the account statement by hand.
export function paymentMethodRu(route: PaymentRoute, providerId: string | null): string {
  const provider = route === PaymentRoute.Card ? cardProviderName(providerId) : null
  return provider ? `оплачено картой через ${provider}` : PAYMENT_ROUTE_RU[route]
}

export function itemLines(items: readonly OrderItemRow[]): string[] {
  return items.map((item) => {
    const variant = item.variantLabel.trim() === '' ? '' : ` (${item.variantLabel})`
    return `${item.quantity} × ${item.productTitle}${variant} — ${money(item.unitPriceCents * item.quantity)}`
  })
}

// One order line as the packing chat reads it: the purchase snapshot, and the
// product as it is now while the bought variant still exists.
export type PackingSource = {
  readonly quantity: number
  readonly productTitle: string
  readonly variantLabel: string
  readonly packingTitle: string | null
  readonly shortTitle: string | null
  readonly color: string | null
  readonly size: string | null
}

export type PackingItem = {
  // The workshop's name; the shop's short title until the owner gives one.
  readonly name: string
  readonly color: string | null
  readonly size: string | null
  readonly quantity: number
}

export function toPackingItem(source: PackingSource): PackingItem {
  // A deleted variant names neither colour nor size: the label bought then
  // stands in for the colour, so the line still says what went in the box.
  const isVariantGone = source.color === null && source.size === null
  return {
    name: source.packingTitle?.trim() || source.shortTitle?.trim() || source.productTitle,
    color: source.color ?? (isVariantGone ? source.variantLabel.trim() || null : null),
    size: source.size,
    quantity: source.quantity,
  }
}

const PACKING_SIZE_LABEL: Record<SizeAxis, string> = {
  [SizeAxis.Size]: 'Размер',
  [SizeAxis.StarlinkModel]: 'Модель',
}

const WAYBILL_SIZE_LABEL: Record<SizeAxis, string> = {
  [SizeAxis.Size]: 'Розмір',
  [SizeAxis.StarlinkModel]: 'Модель',
}

const PACKING_ITEM_SEPARATOR = '+'

// One line of the owner's unshipped sheet, written the way the owner lists
// goods by hand (11.11.2026): the workshop name, «Цвет …», the size or
// Starlink model it is cut to, and the count only when there is more than one.
export function packingItemLines(item: PackingItem): string[] {
  return [
    item.name,
    ...(item.color ? [`Цвет ${item.color}`] : []),
    ...(item.size ? [`${PACKING_SIZE_LABEL[sizeAxisOf([item.size])]} ${item.size}`] : []),
    ...(item.quantity > 1 ? [`${item.quantity} шт`] : []),
  ]
}

// One product on the waybill card, in the workshop's own template
// (16.12.2026): the name, «Колір:», «Кількість:» even for a single piece. The
// template has no size line, but a Starlink cover is cut to its model and a
// suit to its size, so the card still names them or the packer has to guess.
export function waybillItemLines(item: PackingItem): string[] {
  return [
    item.name,
    ...(item.color ? [`Колір: ${item.color}`] : []),
    ...(item.size ? [`${WAYBILL_SIZE_LABEL[sizeAxisOf([item.size])]}: ${item.size}`] : []),
    `Кількість: ${item.quantity}`,
  ]
}

export type WaybillNotice = {
  readonly orderId: string
  readonly orderNumber: string
  readonly waybillNumber: string
  readonly items: readonly PackingItem[]
}

// The packing chat's card for a fresh waybill: the order, what goes in the box
// with «+» between products, and after an empty line the waybill number, the
// way the workshop writes it (16.12.2026). The recipient, the branch and the
// money are on the label and in the admin (owner, 21.10.2026).
export function waybillIssuedTelegramText(notice: WaybillNotice): string {
  return [
    `<b>Заказ ${escapeHtml(notice.orderNumber)}</b>`,
    ...notice.items.flatMap((item, index) => [
      ...(index > 0 ? [PACKING_ITEM_SEPARATOR] : []),
      ...waybillItemLines(item).map(escapeHtml),
    ]),
    '',
    `ТТН ${escapeHtml(notice.waybillNumber)}`,
  ].join('\n')
}

// Plain text under the label file in the packing chat.
export function waybillLabelCaption(waybillNumber: string, orderNumber: string): string {
  return `Этикетка 100×100 · ТТН ${waybillNumber} · заказ ${orderNumber}`
}

export type QuickOrderReminderNotice = {
  readonly orderId: string
  readonly orderNumber: string
  readonly waitingHours: number
  readonly recipient: string
  readonly phone: string | null
  readonly items: readonly OrderItemRow[]
  readonly adminOrderUrl: string
}

// The orders chat is reminded once about a phone-only order nobody has
// called back: the buyer is waiting for the call, not for a parcel.
export function quickOrderReminderTelegramText(notice: QuickOrderReminderNotice): string {
  const buyer = [notice.recipient || 'без имени', notice.phone].filter(Boolean).join(', ')

  return [
    `<b>Заявка ${escapeHtml(notice.orderNumber)} ждёт звонка уже ${notice.waitingHours} ч</b>`,
    '',
    `Покупатель: ${escapeHtml(buyer)}`,
    'Товары:',
    ...itemLines(notice.items).map((line) => `• ${escapeHtml(line)}`),
    '',
    'Позвоните, впишите получателя и отделение — заказ сам перейдёт в «Активные».',
    `<a href="${escapeHtml(notice.adminOrderUrl)}">Заказ в админке</a>`,
  ].join('\n')
}

export type ParcelRefusalNotice = {
  readonly orderId: string
  readonly orderNumber: string
  readonly waybillNumber: string
  // The carrier's own words: "Відмова одержувача".
  readonly statusText: string
  readonly recipient: string
  readonly phone: string | null
  readonly codCents: number
  readonly adminOrderUrl: string
}

// The orders chat hears once that a parcel is coming back. The order has
// become a return already and waits in its tab; closing it, and giving a
// prepaid buyer the money back, stays with the admin.
export function parcelRefusedTelegramText(notice: ParcelRefusalNotice): string {
  const recipient = [notice.recipient, notice.phone].filter(Boolean).join(', ')
  const isPrepaid = notice.codCents === 0
  const cod = isPrepaid ? 'нет — заказ оплачен' : money(notice.codCents)

  return [
    `<b>Отказ от посылки — заказ ${escapeHtml(notice.orderNumber)}</b>`,
    '',
    `ТТН ${escapeHtml(notice.waybillNumber)}: ${escapeHtml(notice.statusText)}`,
    `Получатель: ${escapeHtml(recipient)}`,
    `Контроль оплаты: ${cod}`,
    '',
    'Заказ получил статус «Возврат» и ждёт во вкладке «Возвраты». Когда посылка вернётся, отправьте его в архив.',
    ...(isPrepaid ? ['Заказ был оплачен заранее — верните деньги покупателю.'] : []),
    `<a href="${escapeHtml(notice.adminOrderUrl)}">Заказ в админке</a>`,
  ].join('\n')
}

export function money(cents: number): string {
  return formatMoney(createMoney(cents, Currency.Uah))
}

export { escapeHtml }

// Buyer-facing summary lines of the confirmation mail. Delivery is billed by
// Nova Poshta on receipt, so a zero shipping charge means "carrier's tariff",
// never "free"; a card order is already paid when the mail goes out.
export function buyerThanksLine(orderNumber: string, route: PaymentRoute): string {
  return route === PaymentRoute.Card
    ? `Замовлення ${orderNumber} оплачене — дякуємо.`
    : `Замовлення ${orderNumber} прийняте — дякуємо.`
}

export function buyerShippingLine(carrierName: string, shippingCents: number): string {
  return shippingCents === 0
    ? `Доставка: ${carrierName}, за тарифами перевізника, оплата при отриманні`
    : `Доставка (${carrierName}): ${money(shippingCents)}`
}

export function buyerTotalLabel(route: PaymentRoute): string {
  return route === PaymentRoute.Card ? 'Сплачено карткою' : 'Разом до сплати'
}

// A buyer paying by transfer needs the account in the letter itself: it is
// what they copy into their banking app. Without stored details the letter
// promises them rather than printing an empty block.
export function bankTransferLines(
  requisites: BankRequisites | null,
  orderNumber: string,
  totalCents: number,
): string[] {
  if (!requisites)
    return ['Реквізити для оплати надішлемо окремо — відправка після надходження коштів.']

  return [
    'Реквізити для оплати:',
    `Отримувач: ${requisites.recipient}`,
    `IBAN: ${groupIban(requisites.iban)}`,
    `ІПН / ЄДРПОУ: ${requisites.taxId}`,
    `Банк: ${requisites.bankName}, МФО ${bankMfo(requisites)}, ЄДРПОУ банку ${requisites.bankEdrpou}`,
    `Сума: ${money(totalCents)}`,
    `Призначення платежу: ${paymentPurpose(orderNumber)}`,
    'Відправимо замовлення, щойно кошти надійдуть на рахунок.',
  ]
}

// The carrier in the instrumental case, as the SMS names it.
const CARRIER_BY_UK: Record<Carrier, string> = {
  [Carrier.NovaPost]: 'Новою Поштою',
}

// One SMS when the parcel is on its way: the order, the carrier and the
// waybill number the buyer types into the carrier's app. Two Cyrillic
// segments at most, so no link here — the confirmation SMS carried it.
export function orderShippedSmsText(
  orderNumber: string,
  carrier: Carrier | null,
  trackingNumber: string | null,
): string {
  const sentBy = CARRIER_BY_UK[carrier ?? Carrier.NovaPost]
  const waybill = trackingNumber ? ` ТТН ${trackingNumber}.` : ''
  return `Замовлення ${orderNumber} відправлено ${sentBy}.${waybill}`
}

export type ReviewRequestProduct = {
  readonly name: string
  readonly url: string
}

export const REVIEW_REQUEST_MAIL = {
  subject: (product: ReviewRequestProduct) => `Як вам ${product.name}?`,
  thanks: (orderNumber: string) => `Дякуємо за замовлення ${orderNumber}!`,
  ask: (product: ReviewRequestProduct) =>
    `Якщо ${product.name} уже в роботі, розкажіть, як усе працює: ваш відгук допоможе іншим обрати.`,
  leaveReview: 'Залишити відгук',
  moderation: 'Публікуємо після перевірки, зазвичай протягом доби.',
} as const

// A quick order has nothing settled but the phone, so its SMS says a
// consultant will call (owner's wording, 18.09.2026); a full order only
// confirms. This runs to three Cyrillic segments instead of two.
export function orderPlacedSmsText(
  orderNumber: string,
  trackingUrl: string,
  isQuick: boolean,
): string {
  return isQuick
    ? `Ваше замовлення ${orderNumber} прийнято. Наш консультант скоро зв'яжеться з вами. Відстеження: ${trackingUrl}`
    : `Ваше замовлення ${orderNumber} прийнято. Дякуємо! Відстеження: ${trackingUrl}`
}
