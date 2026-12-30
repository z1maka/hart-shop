import type { InvoiceDocumentView } from '@/features/invoices/queries/get-invoice-document'
import {
  BuyerParty,
  DocumentSheet,
  LABEL_CLASS,
  LinesTable,
  SellerParty,
  Totals,
} from '@/features/invoices/ui/document-parts'

// The invoice as the buyer receives it: one A4 sheet, in Ukrainian, laid out
// as the first invoices made by hand (№ 343, 05.11.2026). The page prints it
// with the browser; nothing around the sheet goes on paper.
export function InvoiceDocument({ invoice }: { readonly invoice: InvoiceDocumentView }) {
  return (
    <DocumentSheet site={invoice.site} phone={invoice.seller.phone} isVoid={invoice.isVoid}>
      <h1 className="mt-[18px] mb-1 font-display text-[20px] font-semibold tracking-[0.01em] normal-case">
        Рахунок на оплату № {invoice.number} від {invoice.issuedOnLong}
      </h1>
      {invoice.orderReference ? (
        <p className="mb-4 text-[#4a5446]">Замовлення {invoice.orderReference}</p>
      ) : (
        <div className="mb-4" />
      )}

      <SellerParty seller={invoice.seller} />
      <BuyerParty buyer={invoice.buyer} />

      <LinesTable lines={invoice.lines} />
      <Totals label="Всього до сплати:" totalLabel={invoice.totalLabel} />

      <p className="mt-3">
        Всього найменувань {invoice.lines.length}, на суму {invoice.totalLabel} грн.
        <br />
        <b>{invoice.totalInWords}, без ПДВ</b>
      </p>

      <div className="mt-4 grid gap-[3px] rounded-[6px] border-[1.5px] border-[#1f2a1f] px-[11px] py-[9px]">
        <span className={LABEL_CLASS}>Призначення платежу</span>
        <span>{invoice.paymentPurpose}</span>
      </div>

      <ul className="mt-3 list-disc pl-4 text-[#2e352d]">
        <li>Рахунок дійсний до {invoice.validUntil} включно.</li>
        <li>Товар відправляємо Новою Поштою після надходження коштів на рахунок.</li>
        <li>
          Доставка не входить у суму рахунку: за тарифами Нової Пошти, сплачує одержувач при
          отриманні.
        </li>
        <li>Видаткову накладну надаємо разом із відвантаженням товару.</li>
      </ul>

      <div className="mt-[34px] flex items-end gap-2.5">
        <span>Виписав(ла):</span>
        <span className="h-[18px] w-[170px] border-b border-[#1a1f1a]" />
        <span>{invoice.signatory}</span>
      </div>
    </DocumentSheet>
  )
}
