import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import { DeliveryKind, NotificationStatus } from '@/db/enums'
import { getAdminOrderView } from '@/features/admin/queries/get-admin-desk'
import {
  NOTIFICATION_KIND_LABELS,
  NOTIFICATION_STATUS_LABELS,
} from '@/features/admin/ui/notification-labels'
import type {
  AdminNotificationView,
  AdminOrderLine,
} from '@/features/orders/queries/get-admin-order'
import { OrderActionsPanel } from '@/features/admin/ui/OrderActionsPanel'
import { PaymentRouteSwitcher } from '@/features/admin/ui/PaymentRouteSwitcher'
import { ChatSaleMarker } from '@/features/admin/ui/ChatSaleMarker'
import { OrderLinesEditor } from '@/features/admin/ui/OrderLinesEditor'
import { PhoneLink } from '@/features/admin/ui/order-cells'
import { TrackingNumberPanel } from '@/features/admin/ui/TrackingNumberPanel'
import { WaybillPanel } from '@/features/admin/ui/WaybillPanel'
import { trafficLabel } from '@/features/orders/model/traffic-labels'
import {
  isParcelAlert,
  orderStatusClass,
  orderStatusLabel,
  parcelStageLabel,
  paymentMethodLabel,
} from '@/features/admin/ui/order-status'
import type { AdminParcelView, AdminPartnerView } from '@/features/orders'
import { getOrderDeliveryNotes, getOrderInvoices, InvoiceBlock } from '@/features/invoices'
import { DeliveryNotePanel } from '@/features/invoices/ui/DeliveryNotePanel'
import { InvoicePanel } from '@/features/invoices/ui/InvoicePanel'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'Заказ',
  robots: { index: false, follow: false },
}

export default function AdminOrderPage({ params }: PageProps<'/admin/orders/[id]'>) {
  return (
    <Suspense fallback={<p className="text-[13.5px] text-muted">Загружаем заказ…</p>}>
      <OrderDetail params={params} />
    </Suspense>
  )
}

async function OrderDetail({ params }: { params: PageProps<'/admin/orders/[id]'>['params'] }) {
  const { id } = await params
  const order = await getAdminOrderView(id)

  if (!order) notFound()
  const now = new Date()
  const [invoices, deliveryNotes] = await Promise.all([
    getOrderInvoices(order.id, now),
    getOrderDeliveryNotes(order.id, now),
  ])
  // A number that came with a waybill issued here is managed by that waybill.
  const trackingPanel = order.waybill.documentRef ? null : (
    <TrackingNumberPanel
      orderId={order.id}
      carrier={order.carrier}
      trackingNumber={order.trackingNumber}
      isPartnerOrder={order.partner !== null}
    />
  )

  return (
    <div>
      <Link
        href="/admin/orders"
        className="mb-3 inline-block text-[13px] font-semibold text-accent-hover hover:underline"
      >
        ← Ко всем заказам
      </Link>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-[22px] font-bold text-ink">{order.orderNumber}</h1>
        <span
          className={cn(
            'inline-block rounded-pill px-2.5 py-1.5 text-[11px] font-semibold',
            orderStatusClass(order.status, order.paymentRoute),
          )}
        >
          {orderStatusLabel(order.status, order.paymentRoute)}
        </span>
        <span className="text-[13px] text-muted">{order.placedAt}</span>
      </div>
      {order.partner ? <PartnerBanner partner={order.partner} /> : null}

      <div className="flex flex-wrap items-start gap-4">
        <div className="grid min-w-[min(100%,340px)] flex-[999_1_460px] grid-cols-1 gap-4">
          {/* First thing the team sees: whether to call at all. */}
          {/* A partner's customer is not called: the banner above says so. */}
          {order.contact.isSpecial && !order.partner ? (
            <section className="rounded-card border border-accent-edge bg-accent-tint p-5">
              <h2 className="mb-2 text-[14px] font-semibold text-ink">Связь с покупателем</h2>
              <p className="text-[13.5px] leading-relaxed text-ink first-letter:uppercase">
                {order.contact.label}
                {order.contact.chatUrl ? (
                  <>
                    {' · '}
                    <a
                      href={order.contact.chatUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold underline underline-offset-2 hover:text-accent-hover"
                    >
                      открыть чат
                    </a>
                  </>
                ) : null}
              </p>
            </section>
          ) : null}

          {/* Above the lines: the buyer's words can change what goes in the box. */}
          {order.customerNote ? (
            <section className="rounded-card border border-accent-edge bg-accent-tint p-5">
              <h2 className="mb-2 text-[14px] font-semibold text-ink">Комментарий покупателя</h2>
              <p className="text-[13.5px] leading-relaxed whitespace-pre-line text-ink">
                {order.customerNote}
              </p>
            </section>
          ) : null}

          <section className="rounded-card border border-subtle bg-surface p-5">
            <h2 className="mb-3 text-[14px] font-semibold text-ink">Состав заказа</h2>
            <OrderLinesList lines={order.lines} />
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr className="text-left text-[12px] text-muted">
                    <th className="pb-2 font-semibold">Товар</th>
                    <th className="pb-2 font-semibold">Артикул</th>
                    <th className="pb-2 pl-3 text-right font-semibold">Кол-во</th>
                    <th className="pb-2 pl-4 text-right font-semibold">Сумма</th>
                  </tr>
                </thead>
                <tbody>
                  {order.lines.map((line) => (
                    <tr key={line.id} className="border-t border-subtle">
                      <td className="py-2.5 pr-3">
                        {line.title}
                        <span className="block text-[12px] text-faint">{line.variantLabel}</span>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap text-muted">{line.sku}</td>
                      <td className="py-2.5 pl-3 text-right text-muted">{line.quantity}</td>
                      <td className="py-2.5 pl-4 text-right font-semibold whitespace-nowrap">
                        {line.linePriceLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="mt-4 grid gap-1.5 border-t border-subtle pt-3.5 text-[13.5px]">
              <Row label="Товары" value={order.subtotalLabel} />
              <Row label="Доставка" value={order.shippingLabel} />
              <Row label="Итого" value={order.totalLabel} isStrong />
              {order.prepaidLabel ? <Row label="Предоплата" value={order.prepaidLabel} /> : null}
              {order.codLabel ? <Row label="Контроль оплаты" value={order.codLabel} /> : null}
            </dl>

            <OrderLinesEditor
              orderId={order.id}
              channel={order.channel}
              lines={order.lines}
              editBlock={order.editBlock}
              liveInvoiceNumber={invoices?.live?.number ?? null}
              liveDeliveryNoteNumber={deliveryNotes?.live?.number ?? null}
            />
          </section>

          <section className="rounded-card border border-subtle bg-surface p-5">
            <h2 className="mb-3 text-[14px] font-semibold text-ink">Покупатель и доставка</h2>
            <dl className="grid gap-1.5 text-[13.5px]">
              <Row label="Получатель" value={order.address.fullName} />
              {order.email ? <Row label="Почта" value={order.email} /> : null}
              {order.address.phone ? (
                <Row label="Телефон" value={<PhoneLink phone={order.address.phone} />} />
              ) : null}
              {order.partner ? null : <Row label="Связь" value={order.contact.label} />}
              <Row
                label="Адрес"
                value={
                  order.deliveryKind === DeliveryKind.Courier
                    ? `${order.address.line1}${order.address.line2 ? `, ${order.address.line2}` : ''}, ${order.address.city}`
                    : (order.pickupPointLabel ?? '—')
                }
              />
              <Row
                label="Оплата"
                value={paymentMethodLabel(order.paymentRoute, order.paymentProvider)}
              />
              <Row
                label="Источник"
                value={order.partner ? 'Партнёр' : trafficLabel(order.traffic)}
              />
              {order.paidAt ? <Row label="Оплачен" value={order.paidAt} /> : null}
              {order.paymentRef ? <Row label="Платёжная ссылка" value={order.paymentRef} /> : null}
              {order.trackingNumber ? (
                <Row label="Трек-номер" value={order.trackingNumber} />
              ) : null}
              <ParcelRow parcel={order.parcel} isTracked={order.isParcelTracked} />
            </dl>
            {order.paymentSwitchTarget ? (
              <PaymentRouteSwitcher orderId={order.id} target={order.paymentSwitchTarget} />
            ) : null}
            {order.canMarkChatSale ? <ChatSaleMarker orderId={order.id} /> : null}
          </section>
        </div>

        <aside className="grid min-w-[min(100%,300px)] flex-[1_1_320px] grid-cols-1 gap-4">
          {/* A partner usually writes the waybill and sends its number. */}
          {order.partner ? trackingPanel : null}
          <WaybillPanel
            // A new composition brings a new weight and cargo description.
            key={order.lines.map((line) => `${line.id}:${line.quantity}`).join(',')}
            orderId={order.id}
            waybill={order.waybill}
            trackingNumber={order.trackingNumber}
            trackingUrl={order.trackingUrl}
          />
          <OrderActionsPanel
            orderId={order.id}
            status={order.status}
            allowedNextStatuses={order.allowedNextStatuses}
            paymentRoute={order.paymentRoute}
          />
          {order.partner ? null : trackingPanel}
          {invoices && invoices.block !== InvoiceBlock.NotTransfer ? (
            <InvoicePanel
              view={invoices}
              transferAccountLabel={order.transferAccount?.label ?? null}
            />
          ) : null}
          {deliveryNotes && deliveryNotes.block !== InvoiceBlock.NotTransfer ? (
            <DeliveryNotePanel view={deliveryNotes} />
          ) : null}
          <NotificationsPanel notifications={order.notifications} />
        </aside>
      </div>
    </div>
  )
}

// Where the parcel is, in the carrier's own words, for a waybill issued here
// or typed from the cabinet alike.
function ParcelRow({
  parcel,
  isTracked,
}: {
  readonly parcel: AdminParcelView | null
  readonly isTracked: boolean
}) {
  if (!parcel) {
    return isTracked ? (
      <Row label="Посылка" value="статус появится после ближайшей проверки — раз в час" />
    ) : null
  }

  const details = [parcel.statusText ? `«${parcel.statusText}»` : '', parcel.updatedAt ?? '']
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">Посылка</dt>
      <dd className="text-right">
        <span
          className={cn(
            'block',
            isParcelAlert(parcel.stage) ? 'font-semibold text-alert' : 'text-ink',
          )}
        >
          {parcelStageLabel(parcel.stage)}
        </span>
        <span className="block text-[12px] text-faint">{details.filter(Boolean).join(' · ')}</span>
      </dd>
    </div>
  )
}

function Row({ label, value, isStrong }: { label: string; value: ReactNode; isStrong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-muted">{label}</dt>
      {/* An address or a payment reference breaks rather than widening the card. */}
      <dd
        className={cn('min-w-0 wrap-anywhere text-ink', isStrong ? 'font-semibold' : 'text-right')}
      >
        {value}
      </dd>
    </div>
  )
}

// The order lines on a phone: four table columns do not fit, and the
// quantity pressed against the sum read as one number («1» + «2 900» = «12 900»).
function OrderLinesList({ lines }: { readonly lines: readonly AdminOrderLine[] }) {
  return (
    <ul className="grid sm:hidden">
      {lines.map((line) => (
        <li
          key={line.id}
          className="grid gap-0.5 border-t border-subtle py-2.5 text-[13.5px] first:border-t-0 first:pt-0"
        >
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 text-ink">{line.title}</span>
            <span className="font-semibold whitespace-nowrap text-ink">{line.linePriceLabel}</span>
          </span>
          <span className="text-[12px] text-faint">{line.variantLabel}</span>
          <span className="text-[12px] wrap-anywhere text-muted">
            {line.sku} · {line.quantity} × {line.unitPriceLabel}
          </span>
        </li>
      ))}
    </ul>
  )
}

// What the shop sent about the order and whether it arrived at the door:
// the answer to «а покупателю ушло?» without opening the logs.
function NotificationsPanel({
  notifications,
}: {
  readonly notifications: readonly AdminNotificationView[]
}) {
  return (
    <section className="rounded-card border border-subtle bg-surface p-5">
      <h2 className="mb-3 text-[14px] font-semibold text-ink">Уведомления</h2>
      {notifications.length === 0 ? (
        <p className="text-[12.5px] text-muted">Пока ничего не отправлялось.</p>
      ) : (
        <ul className="grid gap-2.5 text-[12.5px]">
          {notifications.map((notification) => (
            <li key={notification.id} className="grid gap-0.5">
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-ink">{NOTIFICATION_KIND_LABELS[notification.kind]}</span>
                <span
                  className={cn(
                    'font-semibold whitespace-nowrap',
                    notification.status === NotificationStatus.Failed && 'text-alert',
                    notification.status === NotificationStatus.Skipped && 'text-faint',
                    notification.status === NotificationStatus.Sent && 'text-accent-hover',
                  )}
                >
                  {NOTIFICATION_STATUS_LABELS[notification.status]}
                </span>
              </span>
              <span className="text-[12px] text-faint">
                {notification.at}
                {notification.detail ? ` · ${notification.detail}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// A partner order: the partner pays by invoice and resells under their own
// name; the recipient below is their customer and hears nothing from us.
function PartnerBanner({ partner }: { readonly partner: AdminPartnerView }) {
  return (
    <section className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-card border border-accent-edge bg-accent-tint px-5 py-3.5 text-[13.5px]">
      <span className="rounded-pill bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-fg">
        Дропшиппинг
      </span>
      <span className="font-semibold text-ink">{partner.name}</span>
      {partner.orderRef ? (
        <span className="text-muted">заказ у партнёра {partner.orderRef}</span>
      ) : null}
      <span className="basis-full text-[12.5px] text-muted">
        Письма и SMS получателю не отправляются, в рекламу заказ не уходит. Трек партнёру передаём
        вручную.
      </span>
    </section>
  )
}
