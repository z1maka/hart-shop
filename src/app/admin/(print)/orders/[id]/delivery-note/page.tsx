import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { requireAdminSession } from '@/features/admin'
import { getDeliveryNoteDocument } from '@/features/invoices'
import { DeliveryNoteDocument } from '@/features/invoices/ui/DeliveryNoteDocument'
import { PrintButton } from '@/features/invoices/ui/PrintButton'

export const metadata: Metadata = {
  title: 'Видаткова накладная',
  robots: { index: false, follow: false },
}

// Outside the panel's chrome: the sheet alone, A4, printed or saved as PDF
// from the browser's own dialog.
const PRINT_STYLES = `
@page { size: A4; margin: 14mm 16mm; }
@media print {
  body { background: #fff !important; }
}
`

export default function DeliveryNotePrintPage({
  params,
}: PageProps<'/admin/orders/[id]/delivery-note'>) {
  return (
    <Suspense fallback={<p className="p-6 text-[13.5px] text-muted">Загружаем накладную…</p>}>
      <DeliveryNoteSheet params={params} />
    </Suspense>
  )
}

async function DeliveryNoteSheet({
  params,
}: {
  params: PageProps<'/admin/orders/[id]/delivery-note'>['params']
}) {
  await requireAdminSession()
  const { id } = await params
  const note = await getDeliveryNoteDocument(id)
  if (!note) notFound()

  return (
    <div className="min-h-screen bg-hover pb-10 print:bg-white print:pb-0">
      <style>{PRINT_STYLES}</style>
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 bg-ink px-4 py-3 text-on-dark sm:px-7 print:hidden">
        <Link href={`/admin/orders/${note.orderId}/`} className="text-[13px] font-semibold">
          ← {note.orderNumber}
        </Link>
        <span className="text-[12.5px] text-on-dark/70">
          Видаткова накладная № {note.number} · {note.isVoid ? 'аннулирована' : 'создана'}
        </span>
        <PrintButton label="Печать / PDF" />
      </div>
      <div className="overflow-x-auto px-4 pt-6 sm:px-7 print:overflow-visible print:p-0">
        <DeliveryNoteDocument note={note} />
      </div>
    </div>
  )
}
