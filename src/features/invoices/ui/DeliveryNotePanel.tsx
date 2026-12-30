'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { errorText } from '@/features/admin/ui/messages'
import {
  issueDeliveryNoteAction,
  voidDeliveryNoteAction,
} from '@/features/invoices/actions/delivery-note-actions'
import type { OrderDeliveryNotesView } from '@/features/invoices/queries/get-order-delivery-notes'
import { CopyBuyerLinkButton, StatusBadge } from '@/features/invoices/ui/panel-parts'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Field, inputClassName } from '@/components/ui/Field'
import { cn } from '@/lib/utils'

const STATUS_LABELS = { live: 'Создана', voided: 'Аннулирована', none: 'Не создана' }

type Draft = {
  readonly number: string
  readonly issuedOn: string
  readonly payeeIban: string
  readonly buyerName: string
  readonly taxId: string
  readonly address: string
  readonly phone: string
}

// The delivery note of an order, however it is paid: made out here, printed from
// its own page, voided when it no longer matches.
export function DeliveryNotePanel({ view }: { readonly view: OrderDeliveryNotesView }) {
  const router = useRouter()
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isVoiding, setIsVoiding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function run(work: () => Promise<{ ok: boolean; error?: { code: string; message: string } }>) {
    setError(null)
    startTransition(async () => {
      const result = await work()
      if (!result.ok && result.error) {
        setIsVoiding(false)
        setError(errorText(result.error))
        return
      }
      setIsFormOpen(false)
      setIsVoiding(false)
      router.refresh()
    })
  }

  const { live } = view

  return (
    <section className="rounded-card border border-subtle bg-surface p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-ink">Видаткова накладная</h2>
        <StatusBadge
          isLive={live !== null}
          hasVoided={view.voided.length > 0}
          labels={STATUS_LABELS}
        />
      </div>

      {live ? (
        <div className="grid gap-1">
          <p className="font-display text-[20px] font-semibold text-ink">
            № {live.number} · {live.totalLabel}
          </p>
          <p className="text-[12.5px] text-muted">от {live.issuedOn}</p>
          <p className="text-[12.5px] text-muted">Продавец: {live.sellerName}</p>
          <p className="text-[12.5px] text-muted">
            {[live.buyerName, live.buyerTaxLine].filter(Boolean).join(' · ')}
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <Button asChild size="sm">
              <Link href={`/admin/orders/${view.orderId}/delivery-note/`}>Открыть накладную</Link>
            </Button>
            <CopyBuyerLinkButton link={view.buyerLink} />
            <Button
              variant="secondary"
              size="sm"
              disabled={isPending}
              onClick={() => setIsVoiding(true)}
            >
              Аннулировать
            </Button>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-faint">
            Напечатайте два экземпляра и подпишите: один покупателю, второй вам. По ссылке
            покупатель откроет накладную без входа и сохранит в PDF.
          </p>
        </div>
      ) : null}

      {!live && !view.canIssue ? (
        <p className="text-[12.5px] text-muted">
          Заказ отменён или возвращён — накладная ему не нужна.
        </p>
      ) : null}

      {!live && view.canIssue && !isFormOpen ? (
        <div className="grid gap-2.5">
          <p className="text-[12.5px] leading-relaxed text-muted">
            Товары и сумма берутся из заказа, покупатель — из счёта, а если его нет, из заказа.
          </p>
          <Button onClick={() => setIsFormOpen(true)}>Создать накладную</Button>
        </div>
      ) : null}

      {isFormOpen ? (
        <IssueForm
          view={view}
          isPending={isPending}
          onCancel={() => setIsFormOpen(false)}
          onIssue={(draft) =>
            run(() => issueDeliveryNoteAction({ orderId: view.orderId, ...draft }))
          }
        />
      ) : null}

      {view.voided.length > 0 ? (
        <p className="mt-3 text-[12px] text-faint">
          Аннулированы:{' '}
          {view.voided.map((note) => `№ ${note.number} от ${note.issuedOn}`).join(', ')}
        </p>
      ) : null}

      {error ? <p className="mt-3 text-[13px] font-medium text-alert">{error}</p> : null}

      {live ? (
        <ConfirmDialog
          isOpen={isVoiding}
          onOpenChange={setIsVoiding}
          title={`Аннулировать накладную № ${live.number}?`}
          confirmLabel="Аннулировать"
          cancelLabel="Оставить"
          isPending={isPending}
          isDestructive
          onConfirm={() => run(() => voidDeliveryNoteAction({ noteId: live.id }))}
        >
          Ссылка для покупателя перестанет открываться, а номер останется занят. После этого можно
          создать новую накладную.
        </ConfirmDialog>
      ) : null}
    </section>
  )
}

function payeeHint({ cabinetSender, defaultPayeeIban }: OrderDeliveryNotesView): string {
  if (cabinetSender) {
    return defaultPayeeIban
      ? `Наложенный платёж идёт через кабинет «${cabinetSender}», подставлен счёт этого ФОП. Если деньги пришли другому, выберите его.`
      : `Наложенный платёж идёт через кабинет «${cabinetSender}». Счёта на это имя в списке нет — выберите, кому пришла оплата.`
  }
  return defaultPayeeIban
    ? 'Подставлен счёт из заказа. Если деньги пришли на другой, выберите его.'
    : 'По заказу не видно, какому ФОП пришла оплата, — выберите его.'
}

type IssueFormProps = {
  readonly view: OrderDeliveryNotesView
  readonly isPending: boolean
  readonly onCancel: () => void
  readonly onIssue: (draft: Draft) => void
}

function IssueForm({ view, isPending, onCancel, onIssue }: IssueFormProps) {
  const { prefill } = view
  const [draft, setDraft] = useState<Draft>({
    number: String(view.nextNumber),
    issuedOn: view.defaultIssuedOn,
    payeeIban: view.defaultPayeeIban ?? '',
    buyerName: prefill.name,
    taxId: prefill.taxId ?? '',
    address: prefill.address ?? '',
    phone: prefill.phone ?? '',
  })

  function change(key: keyof Draft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  return (
    <form
      className="grid grid-cols-1 gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        onIssue(draft)
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Номер">
          <input
            value={draft.number}
            onChange={(event) => change('number', event.target.value)}
            inputMode="numeric"
            maxLength={10}
            required
            className={inputClassName}
          />
        </Field>
        <Field label="Дата">
          <input
            type="date"
            value={draft.issuedOn}
            onChange={(event) => change('issuedOn', event.target.value)}
            required
            className={inputClassName}
          />
        </Field>
      </div>
      <Field label="Продавец — на чей счёт пришла оплата">
        <select
          value={draft.payeeIban}
          onChange={(event) => change('payeeIban', event.target.value)}
          required
          className={cn(inputClassName, 'w-full min-w-0 truncate')}
        >
          <option value="" disabled>
            Выберите счёт
          </option>
          {view.payees.map((payee) => (
            <option key={payee.iban} value={payee.iban}>
              {payee.recipient} — {payee.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid gap-1 text-[12px] leading-relaxed text-faint">
        <p>{payeeHint(view)}</p>
        {view.isPaid ? null : (
          <p>
            Оплата по заказу ещё не отмечена. Если деньги придут другому ФОП, накладную нужно будет
            аннулировать и создать заново.
          </p>
        )}
        <p>
          Нужного ФОП нет в списке? Добавьте его счёт в{' '}
          <Link href="/admin/settings/requisites/" className="font-semibold text-ink underline">
            Настройки → Реквизиты
          </Link>
          .
        </p>
      </div>
      <Field label="Покупатель — как в накладной">
        <input
          value={draft.buyerName}
          onChange={(event) => change('buyerName', event.target.value)}
          placeholder="ФОП Прізвище Ім’я По батькові або ТОВ «…»"
          maxLength={200}
          required
          className={inputClassName}
        />
      </Field>
      <Field label="ЄДРПОУ / РНОКПП">
        <input
          value={draft.taxId}
          onChange={(event) => change('taxId', event.target.value)}
          placeholder="8 или 10 цифр"
          inputMode="numeric"
          maxLength={10}
          className={inputClassName}
        />
      </Field>
      <Field label="Адрес покупателя (необязательно)">
        <input
          value={draft.address}
          onChange={(event) => change('address', event.target.value)}
          maxLength={300}
          className={inputClassName}
        />
      </Field>
      <Field label="Телефон покупателя (необязательно)">
        <input
          value={draft.phone}
          onChange={(event) => change('phone', event.target.value)}
          maxLength={32}
          className={inputClassName}
        />
      </Field>
      <p className="text-[12px] leading-relaxed text-faint">
        Номер можно поменять: следующая накладная продолжит с самого большого.
      </p>
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Сохраняем…' : 'Сохранить накладную'}
        </Button>
        <Button type="button" variant="quiet" disabled={isPending} onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
