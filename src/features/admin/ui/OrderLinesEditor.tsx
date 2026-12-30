'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  editOrderLinesAction,
  type OrderLinesEditOutcome,
} from '@/features/admin/actions/order-actions'
import { errorText } from '@/features/admin/ui/messages'
import { VariantSearchBox } from '@/features/admin/ui/VariantSearchBox'
import type { AddableVariant, AdminOrderLine } from '@/features/orders'
import { ORDER_LINE_MAX_QUANTITY, OrderEditBlock } from '@/features/orders/model/order-edit'
import { SalesChannel } from '@/db/enums'
import { Button } from '@/components/ui/Button'
import { inputClassName } from '@/components/ui/Field'
import { createMoney, Currency, formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'

type OrderLinesEditorProps = {
  readonly orderId: string
  readonly channel: SalesChannel
  readonly lines: readonly AdminOrderLine[]
  readonly editBlock: OrderEditBlock | null
  // The live invoice the edit would void; null when there is none.
  readonly liveInvoiceNumber: number | null
  readonly liveDeliveryNoteNumber: number | null
}

type DraftLine = {
  readonly variantId: string
  readonly title: string
  readonly variantLabel: string
  readonly sku: string
  readonly quantity: number
  readonly priceLabel: string
  // Whole hryvnias per unit as typed; blank keeps the channel's pricing.
  readonly agreedPrice: string
  readonly isNew: boolean
}

const EDIT_BLOCK_HINTS: Record<OrderEditBlock, string> = {
  [OrderEditBlock.Closed]: 'Заказ закрыт — состав больше не меняется.',
  [OrderEditBlock.Waybill]:
    'Чтобы поменять состав, сначала удалите накладную или сотрите трек-номер, введённый вручную.',
  [OrderEditBlock.Card]: 'Заказ с оплатой картой не меняется: добавку оформите отдельным заказом.',
  [OrderEditBlock.Paid]: 'Перевод уже получен — добавку оформите отдельным заказом.',
}

// How a changed line is priced again, in the order's channel.
const REPRICING_HINTS: Record<SalesChannel, string> = {
  [SalesChannel.Site]:
    'У товаров, чьё количество меняется, цена пересчитается по каталогу — с оптом, как в корзине.',
  [SalesChannel.Dropship]:
    'Строки, что уже в заказе, сохраняют свою цену — договорную или из карточки, при любом количестве. Новый товар встанет по цене дропшиппера из карточки.',
}

// A deal made with the buyer by phone or in a messenger: the line's price per
// unit, in whole hryvnias, goes into the stats and the workshop's acts as is.
const AGREED_PRICE_HINT =
  '«Своя цена» — договорная цена за штуку в целых гривнах, например со скидкой. Пусто — цена по правилам выше. Если потом поменять количество, цену нужно вписать снова.'
const WHOLE_HRYVNIAS = /^\d{1,6}$/

export function OrderLinesEditor({
  orderId,
  channel,
  lines,
  editBlock,
  liveInvoiceNumber,
  liveDeliveryNoteNumber,
}: OrderLinesEditorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  if (editBlock) {
    return <p className="mt-3 text-[12.5px] text-muted">{EDIT_BLOCK_HINTS[editBlock]}</p>
  }

  function saved(outcome: OrderLinesEditOutcome) {
    setIsOpen(false)
    const voided = outcome.voidedInvoiceNumber
      ? ` Счёт № ${outcome.voidedInvoiceNumber} аннулирован — выставьте новый.`
      : ''
    const voidedNote = outcome.voidedDeliveryNoteNumber
      ? ` Видаткова накладная № ${outcome.voidedDeliveryNoteNumber} аннулирована — создайте новую.`
      : ''
    setNotice(
      `Состав сохранён. Итого: ${moneyLabel(outcome.previousTotalCents)} → ${moneyLabel(outcome.totalCents)}.${voided}${voidedNote}`,
    )
  }

  return (
    <div className="mt-4 border-t border-subtle pt-3.5">
      {notice ? <p className="mb-3 text-[13px] text-ink">{notice}</p> : null}
      {isOpen ? (
        <LinesForm
          orderId={orderId}
          channel={channel}
          lines={lines}
          liveInvoiceNumber={liveInvoiceNumber}
          liveDeliveryNoteNumber={liveDeliveryNoteNumber}
          onSaved={saved}
          onCancel={() => setIsOpen(false)}
        />
      ) : (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setNotice(null)
            setIsOpen(true)
          }}
        >
          Изменить состав
        </Button>
      )}
    </div>
  )
}

type LinesFormProps = {
  readonly orderId: string
  readonly channel: SalesChannel
  readonly lines: readonly AdminOrderLine[]
  readonly liveInvoiceNumber: number | null
  readonly liveDeliveryNoteNumber: number | null
  readonly onSaved: (outcome: OrderLinesEditOutcome) => void
  readonly onCancel: () => void
}

function LinesForm({
  orderId,
  channel,
  lines,
  liveInvoiceNumber,
  liveDeliveryNoteNumber,
  onSaved,
  onCancel,
}: LinesFormProps) {
  const router = useRouter()
  const [draft, setDraft] = useState<readonly DraftLine[]>(() => lines.flatMap(draftLineOf))
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const frozen = lines.filter((line) => line.variantId === null)

  // A line at zero stays in the list while the admin retypes its quantity;
  // the server drops it on save.
  function setQuantity(variantId: string, quantity: number) {
    setDraft((current) =>
      current.map((line) => (line.variantId === variantId ? { ...line, quantity } : line)),
    )
  }

  function setAgreedPrice(variantId: string, agreedPrice: string) {
    setDraft((current) =>
      current.map((line) => (line.variantId === variantId ? { ...line, agreedPrice } : line)),
    )
  }

  function add(variant: AddableVariant) {
    const unitPriceCents = variant.unitPriceCents
    if (unitPriceCents === null) return
    setDraft((current) =>
      current.some((line) => line.variantId === variant.variantId)
        ? current.map((line) =>
            line.variantId === variant.variantId ? { ...line, quantity: line.quantity + 1 } : line,
          )
        : [...current, addedLineOf(variant, unitPriceCents)],
    )
  }

  function save() {
    setError(null)
    if (draft.some((line) => !isAgreedPriceValid(line.agreedPrice))) {
      setError('Своя цена — целое число гривен больше нуля, без копеек.')
      return
    }
    startTransition(async () => {
      const result = await editOrderLinesAction({ orderId, lines: draft.map(requestedLineOf) })
      if (!result.ok) {
        setError(errorText(result.error))
        return
      }

      onSaved(result.data)
      router.refresh()
    })
  }

  return (
    <div className="grid gap-3">
      <ul className="grid gap-2">
        {draft.map((line) => (
          <DraftRow
            key={line.variantId}
            line={line}
            onQuantity={setQuantity}
            onAgreedPrice={setAgreedPrice}
          />
        ))}
        {frozen.map((line) => (
          <li key={line.id} className="text-[12.5px] text-muted">
            {line.title} × {line.quantity} — вариант удалён из каталога, строка не меняется.
          </li>
        ))}
      </ul>
      <VariantSearchBox channel={channel} onPick={add} />
      <p className="text-[12px] leading-relaxed text-muted">
        {REPRICING_HINTS[channel]} {AGREED_PRICE_HINT} Остаток на складе обновится. Покупателю
        ничего не отправляется.
      </p>
      {liveInvoiceNumber ? (
        <p className="rounded-control border border-alert-edge bg-alert-soft px-3 py-2 text-[12.5px] leading-relaxed text-alert">
          По заказу выставлен счёт № {liveInvoiceNumber}. Если сохранить новый состав, счёт будет
          аннулирован, а новый получит следующий номер — его нужно будет отправить заново.
        </p>
      ) : null}
      {liveDeliveryNoteNumber ? (
        <p className="rounded-control border border-alert-edge bg-alert-soft px-3 py-2 text-[12.5px] leading-relaxed text-alert">
          Видаткова накладная № {liveDeliveryNoteNumber} тоже будет аннулирована — после сохранения
          создайте новую.
        </p>
      ) : null}
      {error ? <p className="text-[13px] text-alert">{error}</p> : null}
      <div className="flex flex-wrap gap-2.5">
        <Button disabled={isPending || draft.length === 0} onClick={save}>
          {isPending ? 'Сохраняем…' : 'Сохранить состав'}
        </Button>
        <Button variant="quiet" disabled={isPending} onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </div>
  )
}

type DraftRowProps = {
  readonly line: DraftLine
  readonly onQuantity: (variantId: string, quantity: number) => void
  readonly onAgreedPrice: (variantId: string, agreedPrice: string) => void
}

function DraftRow({ line, onQuantity, onAgreedPrice }: DraftRowProps) {
  const isRemoved = line.quantity === 0

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13.5px]">
      <span className={cn('min-w-0 flex-1 basis-56', isRemoved && 'text-faint line-through')}>
        {line.title}
        <span className="block text-[12px] text-faint">
          {[line.variantLabel, line.sku, line.priceLabel].filter(Boolean).join(' · ')}
          {line.isNew ? ' · новая позиция' : ''}
        </span>
      </span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={ORDER_LINE_MAX_QUANTITY}
        value={line.quantity}
        aria-label={`Количество: ${line.title}`}
        onChange={(event) => onQuantity(line.variantId, clampQuantity(event.target.value))}
        className={cn(inputClassName, 'w-24')}
      />
      <input
        inputMode="numeric"
        value={line.agreedPrice}
        placeholder="Своя цена, ₴"
        aria-label={`Своя цена за штуку, грн: ${line.title}`}
        onChange={(event) => onAgreedPrice(line.variantId, event.target.value.trim())}
        className={cn(
          inputClassName,
          'w-36',
          !isAgreedPriceValid(line.agreedPrice) && 'border-alert-edge',
        )}
      />
      <Button variant="quiet" size="sm" onClick={() => onQuantity(line.variantId, 0)}>
        Убрать
      </Button>
    </li>
  )
}

function draftLineOf(line: AdminOrderLine): DraftLine[] {
  if (!line.variantId) return []

  return [
    {
      variantId: line.variantId,
      title: line.title,
      variantLabel: line.variantLabel,
      sku: line.sku,
      quantity: line.quantity,
      priceLabel: line.unitPriceLabel,
      agreedPrice: '',
      isNew: false,
    },
  ]
}

function addedLineOf(variant: AddableVariant, unitPriceCents: number): DraftLine {
  return {
    variantId: variant.variantId,
    title: variant.title,
    variantLabel: variant.variantLabel,
    sku: variant.sku,
    quantity: 1,
    priceLabel: moneyLabel(unitPriceCents),
    agreedPrice: '',
    isNew: true,
  }
}

function isAgreedPriceValid(typed: string): boolean {
  return typed === '' || (WHOLE_HRYVNIAS.test(typed) && Number(typed) > 0)
}

function requestedLineOf(line: DraftLine) {
  const request = { variantId: line.variantId, quantity: line.quantity }
  return line.agreedPrice === ''
    ? request
    : { ...request, agreedUnitPrice: Number(line.agreedPrice) }
}

function clampQuantity(typed: string): number {
  const quantity = Number.parseInt(typed, 10)
  if (Number.isNaN(quantity)) return 0
  return Math.min(ORDER_LINE_MAX_QUANTITY, Math.max(0, quantity))
}

function moneyLabel(cents: number): string {
  return formatMoney(createMoney(cents, Currency.Uah))
}
