import type {
  InvoiceLineSnapshot,
  InvoiceParty,
  InvoiceSeller,
} from '@/features/invoices/model/invoice'
import { groupIban } from '@/lib/iban'
import { taxIdLabel } from '@/lib/tax-id'

// How the invoice and the delivery note print what they have in common.

export type SellerView = InvoiceSeller & { readonly ibanGrouped: string }

export type BuyerView = {
  readonly name: string
  readonly taxLine: string | null
  readonly address: string | null
  readonly phone: string | null
}

export type DocumentLineView = {
  readonly sku: string
  readonly name: string
  readonly quantity: number
  readonly unitPriceLabel: string
  readonly sumLabel: string
}

const KOPIYKY_PER_HRYVNIA = 100
const amount = new Intl.NumberFormat('uk-UA', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const longDate = new Intl.DateTimeFormat('uk-UA', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export function hryvni(cents: number): string {
  return amount.format(cents / KOPIYKY_PER_HRYVNIA)
}

// «2026-12-30» → «30 грудня 2026 р.».
export function longDay(isoDay: string): string {
  return longDate.format(new Date(`${isoDay}T00:00:00Z`))
}

export function sellerViewOf(seller: InvoiceSeller): SellerView {
  return { ...seller, ibanGrouped: groupIban(seller.iban) }
}

export function buyerViewOf(buyer: InvoiceParty): BuyerView {
  return {
    name: buyer.name,
    taxLine: buyer.taxId ? `${taxIdLabel(buyer.taxId)} ${buyer.taxId}` : null,
    address: buyer.address,
    phone: buyer.phone,
  }
}

export function lineViewsOf(lines: readonly InvoiceLineSnapshot[]): DocumentLineView[] {
  return lines.map((line) => ({
    sku: line.sku,
    name: line.name,
    quantity: line.quantity,
    unitPriceLabel: hryvni(line.unitPriceCents),
    sumLabel: hryvni(line.unitPriceCents * line.quantity),
  }))
}
