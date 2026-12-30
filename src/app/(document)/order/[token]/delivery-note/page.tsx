import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { getBuyerDeliveryNoteDocument } from '@/features/invoices'
import { DeliveryNoteDocument } from '@/features/invoices/ui/DeliveryNoteDocument'
import { PrintButton } from '@/features/invoices/ui/PrintButton'

export const metadata: Metadata = {
  title: 'Видаткова накладна',
  robots: { index: false, follow: false },
}

// The delivery note the admin sends a buyer as a link: outside the shop's chrome,
// A4, saved as PDF from the browser's own dialog. The order's secret token
// is the only key, as for the order page.
const PRINT_STYLES = `
@page { size: A4; margin: 14mm 16mm; }
@media print {
  body { background: #fff !important; }
}
`

export default function BuyerDeliveryNotePage({
  params,
}: PageProps<'/order/[token]/delivery-note'>) {
  return (
    <Suspense fallback={<p className="p-6 text-[13.5px] text-muted">…</p>}>
      <DeliveryNoteSheet params={params} />
    </Suspense>
  )
}

async function DeliveryNoteSheet({
  params,
}: {
  params: PageProps<'/order/[token]/delivery-note'>['params']
}) {
  const { token } = await params
  const [note, t] = await Promise.all([
    getBuyerDeliveryNoteDocument(token),
    getTranslations('deliveryNotePage'),
  ])
  if (!note) notFound()

  return (
    <div className="min-h-screen bg-hover pb-10 print:bg-white print:pb-0">
      <style>{PRINT_STYLES}</style>
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 bg-ink px-4 py-3 text-on-dark sm:px-7 print:hidden">
        <span className="text-[13px] font-semibold">{t('heading', { number: note.number })}</span>
        <PrintButton label={t('save')} />
        <p className="w-full text-[12px] text-on-dark/70">{t('hint')}</p>
      </div>
      <div className="overflow-x-auto px-4 pt-6 sm:px-7 print:overflow-visible print:p-0">
        <DeliveryNoteDocument note={note} />
      </div>
    </div>
  )
}
