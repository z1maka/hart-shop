'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/Button'
import { Field, inputClassName } from '@/components/ui/Field'
import { setProductionCostsAction } from '@/features/admin/actions/order-actions'
import {
  productionCostInput,
  typedProductionCostCents,
} from '@/features/admin/model/production-cost-input'
import { errorText } from '@/features/admin/ui/messages'
import { NoticeLine, type Notice } from '@/features/admin/ui/waybill-form-parts'
import type { ProductionCostLine } from '@/features/orders'

type ProductionCostEditorProps = {
  readonly orderId: string
  readonly lines: readonly ProductionCostLine[]
}

// What sewing each line cost the workshop. The order copies it from the
// product when it is placed, so a cost entered on the product later never
// reaches the order: here it is filled in by hand.
export function ProductionCostEditor({ orderId, lines }: ProductionCostEditorProps) {
  const router = useRouter()
  const [typed, setTyped] = useState<Readonly<Record<string, string>>>({})
  const [notice, setNotice] = useState<Notice | null>(null)
  const [isPending, startTransition] = useTransition()

  const missingCount = lines.filter((line) => line.unitProductionCostCents === null).length
  // Opens by itself while something is missing, and stays open after the save
  // so that its answer is seen.
  const [isOpen, setIsOpen] = useState(missingCount > 0)
  const entries = lines.map((line) => {
    const input = typed[line.itemId] ?? productionCostInput(line.unitProductionCostCents)
    return { line, input, cents: typedProductionCostCents(input) }
  })
  const changes = entries.flatMap(({ line, input, cents }) =>
    cents === line.unitProductionCostCents ? [] : [{ itemId: line.itemId, cost: input }],
  )
  const isValid = entries.every((entry) => entry.cents !== undefined)

  function save() {
    setNotice(null)
    startTransition(async () => {
      const result = await setProductionCostsAction({ orderId, lines: changes }).catch(() => null)
      if (!result) {
        setNotice({ text: 'Нет ответа от сервера. Обновите страницу.', isError: true })
        return
      }
      if (!result.ok) {
        setNotice({ text: errorText(result.error), isError: true })
        return
      }
      setTyped({})
      setNotice({ text: 'Себестоимость сохранена.', isError: false })
      router.refresh()
    })
  }

  return (
    <details
      className="rounded-card border border-subtle bg-surface p-5"
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-[14px] font-semibold text-ink">
        Себестоимость цеха
        {missingCount > 0 ? (
          <span className="ml-2 text-[12.5px] font-medium text-alert">
            не указана: {missingCount}
          </span>
        ) : null}
      </summary>
      <div className="mt-3 grid gap-3">
        {entries.map(({ line, input, cents }) => (
          <Field
            key={line.itemId}
            label={`${line.title}${line.variantLabel ? `, ${line.variantLabel}` : ''} · ${line.quantity} шт. — за 1 шт., грн`}
            error={cents === undefined ? 'Число больше нуля, например 2300' : undefined}
          >
            <input
              className={inputClassName}
              inputMode="decimal"
              placeholder="Не указана"
              value={input}
              onChange={(event) => {
                const { value } = event.target
                setTyped((current) => ({ ...current, [line.itemId]: value }))
              }}
            />
          </Field>
        ))}
        <p className="text-[12.5px] leading-relaxed text-muted">
          Нужна для заработка цеха в расчётах и статистике. На сумму, которую цех должен магазину,
          не влияет. Уже созданный акт не изменится.
        </p>
        <div>
          <Button
            variant="secondary"
            size="sm"
            disabled={isPending || !isValid || changes.length === 0}
            onClick={save}
          >
            {isPending ? 'Сохраняем…' : 'Сохранить себестоимость'}
          </Button>
        </div>
        <NoticeLine notice={notice} />
      </div>
    </details>
  )
}
