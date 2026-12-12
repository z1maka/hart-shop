import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getPaymentSettingsBoard } from '@/features/admin/queries/get-payment-settings'
import { PaymentSettingsBoard } from '@/features/admin/ui/PaymentSettingsBoard'
import { SettingsNav } from '@/features/admin/ui/SettingsNav'

export const metadata: Metadata = {
  title: 'Оплата',
  robots: { index: false, follow: false },
}

export default function AdminPaymentSettingsPage() {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <SettingsNav current="/admin/settings/payments" />
      <div className="min-w-[min(100%,320px)] flex-[999_1_560px]">
        <Suspense fallback={<p className="text-[13.5px] text-muted">Загружаем настройки…</p>}>
          <Board />
        </Suspense>
      </div>
    </div>
  )
}

async function Board() {
  const board = await getPaymentSettingsBoard()

  return <PaymentSettingsBoard board={board} />
}
