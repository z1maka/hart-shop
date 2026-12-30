import Image from 'next/image'
import type {
  BuyerView,
  DocumentLineView,
  SellerView,
} from '@/features/invoices/queries/document-format'

// What the shop's papers for a buyer share — the invoice and the delivery
// note: the A4 sheet, its letterhead, the parties, the lines and the sums.

const LOGO_SRC = '/logo/hart-horizontal-dark.png'
const LOGO_HEIGHT = 34
const LOGO_WIDTH = Math.round((LOGO_HEIGHT * 683) / 160)

export function DocumentSheet({
  site,
  phone,
  isVoid,
  children,
}: {
  readonly site: string
  readonly phone: string
  readonly isVoid: boolean
  readonly children: React.ReactNode
}) {
  return (
    <article
      lang="uk"
      className="invoice-sheet relative mx-auto min-h-[297mm] w-[210mm] bg-white px-[16mm] py-[14mm] font-sans text-[10.5px] leading-[1.45] text-[#1a1f1a] shadow-card print:min-h-0 print:w-auto print:p-0 print:shadow-none"
    >
      {isVoid ? <VoidStamp /> : null}
      <header className="flex items-center justify-between border-b-2 border-[#1f2a1f] pb-2.5">
        <Image src={LOGO_SRC} alt="Гарт" width={LOGO_WIDTH} height={LOGO_HEIGHT} priority />
        <p className="text-right text-[9.5px] text-[#4a5446]">
          {site}
          <br />
          {phone}
        </p>
      </header>
      {children}
    </article>
  )
}

export function SellerParty({ seller }: { readonly seller: SellerView }) {
  return (
    <Party label="Постачальник">
      <b>{seller.name}</b>
      <span>РНОКПП {seller.taxId}</span>
      {seller.addressLines.length > 0 ? (
        <span>Адреса: {seller.addressLines.join(', ')}</span>
      ) : null}
      <span>
        IBAN <span className="font-mono text-[10px] tracking-[0.02em]">{seller.ibanGrouped}</span>
      </span>
      <span>
        {seller.bankName}, МФО {seller.mfo}, ЄДРПОУ банку {seller.bankEdrpou}
      </span>
      <span>
        Тел. {seller.phone}, {seller.email}
      </span>
      <span>Платник єдиного податку, не є платником ПДВ</span>
    </Party>
  )
}

export function BuyerParty({ buyer }: { readonly buyer: BuyerView }) {
  return (
    <Party label="Покупець">
      <b>{buyer.name}</b>
      {buyer.taxLine ? <span>{buyer.taxLine}</span> : null}
      {buyer.address ? <span>Адреса: {buyer.address}</span> : null}
      {buyer.phone ? <span>Тел. {buyer.phone}</span> : null}
    </Party>
  )
}

export const LABEL_CLASS = 'text-[8.5px] font-bold tracking-[0.06em] text-[#4a5446] uppercase'

export function Party({
  label,
  children,
}: {
  readonly label: string
  readonly children: React.ReactNode
}) {
  return (
    <div className="grid grid-cols-[96px_1fr] gap-2.5 border-b border-[#d5d9cf] py-[9px]">
      <span className={`${LABEL_CLASS} pt-0.5`}>{label}</span>
      <div className="grid">{children}</div>
    </div>
  )
}

const TH_CLASS = 'bg-[#1f2a1f] px-[7px] py-1.5 text-left text-[9px] font-semibold text-[#eef0e8]'
const TD_CLASS = 'border-b border-[#d5d9cf] p-[7px] align-top'

export function LinesTable({ lines }: { readonly lines: readonly DocumentLineView[] }) {
  return (
    <table className="mt-4 w-full border-collapse print:[print-color-adjust:exact]">
      <thead>
        <tr>
          <th className={`${TH_CLASS} w-[22px]`}>№</th>
          <th className={TH_CLASS}>Артикул</th>
          <th className={TH_CLASS}>Товар</th>
          <th className={`${TH_CLASS} text-center`}>Од.</th>
          <th className={`${TH_CLASS} text-right`}>К-сть</th>
          <th className={`${TH_CLASS} text-right`}>Ціна без ПДВ, грн</th>
          <th className={`${TH_CLASS} text-right`}>Сума без ПДВ, грн</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line, index) => (
          <tr key={`${line.sku}-${index}`}>
            <td className={TD_CLASS}>{index + 1}</td>
            <td className={`${TD_CLASS} text-[9.5px] whitespace-nowrap text-[#4a5446]`}>
              {line.sku}
            </td>
            <td className={TD_CLASS}>{line.name}</td>
            <td className={`${TD_CLASS} text-center`}>шт.</td>
            <td className={`${TD_CLASS} text-right`}>{line.quantity}</td>
            <td className={`${TD_CLASS} text-right whitespace-nowrap`}>{line.unitPriceLabel}</td>
            <td className={`${TD_CLASS} text-right whitespace-nowrap`}>{line.sumLabel}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function Totals({
  label,
  totalLabel,
}: {
  readonly label: string
  readonly totalLabel: string
}) {
  return (
    <table className="mt-2 ml-auto w-[260px] border-collapse">
      <tbody>
        <tr>
          <td className="px-[7px] py-[3px]">Разом:</td>
          <td className="px-[7px] py-[3px] text-right whitespace-nowrap">{totalLabel}</td>
        </tr>
        <tr>
          <td className="px-[7px] py-[3px]">ПДВ:</td>
          <td className="px-[7px] py-[3px] text-right">без ПДВ</td>
        </tr>
        <tr className="text-[12px] font-bold">
          <td className="border-t-[1.5px] border-[#1f2a1f] px-[7px] pt-1.5">{label}</td>
          <td className="border-t-[1.5px] border-[#1f2a1f] px-[7px] pt-1.5 text-right whitespace-nowrap">
            {totalLabel}
          </td>
        </tr>
      </tbody>
    </table>
  )
}

// A voided paper can still be opened to check what the buyer was sent; it
// must never pass for a live one on paper.
export function VoidStamp() {
  return (
    <span className="pointer-events-none absolute top-[40%] left-1/2 -translate-x-1/2 -rotate-12 rounded-[6px] border-4 border-alert px-6 py-2 font-display text-[40px] font-bold tracking-[0.1em] text-alert opacity-70">
      АНУЛЬОВАНО
    </span>
  )
}
