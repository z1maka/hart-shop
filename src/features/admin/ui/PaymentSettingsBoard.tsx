'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CardPaymentMode } from '@/config/payments'
import { setCardPaymentModeAction } from '@/features/admin/actions/payment-settings-actions'
import type { PaymentSettingsBoardView } from '@/features/admin/queries/get-payment-settings'
import { errorText } from '@/features/admin/ui/messages'
import { cn } from '@/lib/utils'

const MODES = [CardPaymentMode.On, CardPaymentMode.Off] as const

const MODE_LABELS: Record<CardPaymentMode, string> = {
  [CardPaymentMode.On]: 'Включена',
  [CardPaymentMode.Off]: 'Выключена',
}

const MODE_DESCRIPTIONS: Record<CardPaymentMode, string> = {
  [CardPaymentMode.On]:
    'Покупатель видит «Карткою онлайн — plata by mono» и платит на странице monobank.',
  [CardPaymentMode.Off]:
    'Покупатель не видит оплату картой: остаются наложенный платёж и оплата по реквизитам.',
}

// One switch for now: the owner pauses card payment while the acquirer
// account is being sorted out and turns it back on without a deploy.
export function PaymentSettingsBoard({ board }: { readonly board: PaymentSettingsBoardView }) {
  const router = useRouter()
  const [mode, setMode] = useState<CardPaymentMode>(board.cardMode)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  // The switch moves at once; a refused save puts it back where the server has it.
  function changeMode(next: CardPaymentMode) {
    if (next === mode) return
    const previous = mode
    setMode(next)
    setError(null)
    startTransition(async () => {
      const result = await setCardPaymentModeAction({ mode: next })
      if (!result.ok) {
        setMode(previous)
        setError(errorText(result.error))
        return
      }
      router.refresh()
    })
  }

  return (
    <div>
      <div className="mb-5">
        <h1 className="mb-1.5 font-display text-[19px] font-bold text-ink">Оплата на сайте</h1>
        <p className="max-w-[70ch] text-[13px] leading-relaxed text-muted">
          Способы оплаты, которые покупатель видит при оформлении заказа. Наложенный платёж есть
          всегда, оплата по реквизитам — пока есть активный счёт.
        </p>
      </div>

      {error ? (
        <p className="mb-3 rounded-card border border-alert-edge bg-alert-soft px-4 py-3 text-[12.5px] font-medium text-alert">
          {error}
        </p>
      ) : null}

      <section className="rounded-card border border-subtle bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-[1_1_320px]">
            <h2 className="text-[14px] font-semibold text-ink">Картой онлайн · monobank</h2>
            <p className="mt-1 max-w-[62ch] text-[13px] leading-relaxed text-muted">
              {MODE_DESCRIPTIONS[mode]}
            </p>
          </div>
          <div
            role="group"
            aria-label="Оплата картой"
            className="flex gap-1 rounded-[10px] bg-hover p-1"
          >
            {MODES.map((entry) => (
              <button
                key={entry}
                type="button"
                aria-pressed={mode === entry}
                disabled={isPending}
                onClick={() => changeMode(entry)}
                className={cn(
                  'inline-flex min-h-9.5 items-center rounded-chip px-3.5 text-[12.5px] font-semibold transition-colors disabled:opacity-60',
                  mode === entry ? 'bg-ink text-on-dark' : 'text-ink hover:bg-surface',
                )}
              >
                {MODE_LABELS[entry]}
              </button>
            ))}
          </div>
        </div>

        {board.isCardConfigured ? null : (
          <p className="mt-4 text-[12.5px] leading-relaxed font-medium text-alert">
            Токен monobank не задан: оплаты картой на сайте нет при любом положении переключателя.
          </p>
        )}
      </section>

      <p className="mt-4 max-w-[80ch] text-[12.5px] leading-relaxed text-faint">
        Переключатель действует сразу, без выкладки. Заказы, которые уже оплачены или ждут оплаты
        картой, он не трогает.
      </p>
    </div>
  )
}
