import type { DeliveryNoteDocumentView } from '@/features/invoices/queries/get-delivery-note-document'
import {
  BuyerParty,
  DocumentSheet,
  LinesTable,
  Party,
  SellerParty,
  Totals,
} from '@/features/invoices/ui/document-parts'

// The delivery note («видаткова накладна»): the invoice's sheet with what a
// hand-over needs instead of payment terms — the basis and two signatures.
export function DeliveryNoteDocument({ note }: { readonly note: DeliveryNoteDocumentView }) {
  return (
    <DocumentSheet site={note.site} phone={note.seller.phone} isVoid={note.isVoid}>
      <h1 className="mt-[18px] mb-4 font-display text-[20px] font-semibold tracking-[0.01em] normal-case">
        Видаткова накладна № {note.number} від {note.issuedOnLong}
      </h1>

      <SellerParty seller={note.seller} />
      <BuyerParty buyer={note.buyer} />
      {note.basis ? (
        <Party label="Підстава">
          <span>{note.basis}</span>
        </Party>
      ) : null}

      <LinesTable lines={note.lines} />
      <Totals label="Всього:" totalLabel={note.totalLabel} />

      <p className="mt-3">
        Всього найменувань {note.lines.length}, на суму {note.totalLabel} грн.
        <br />
        <b>{note.totalInWords}, без ПДВ</b>
      </p>

      <div className="mt-[34px] grid break-inside-avoid grid-cols-2 gap-8">
        <Signature label="Відвантажив(ла):" caption={note.signatory} />
        <Signature label="Отримав(ла):" caption="посада, прізвище, ініціали, підпис" />
      </div>
    </DocumentSheet>
  )
}

function Signature({ label, caption }: { readonly label: string; readonly caption: string }) {
  return (
    <div>
      <p>{label}</p>
      <div className="mt-6 border-b border-[#1a1f1a]" />
      <p className="mt-1 text-[9.5px] text-[#4a5446]">{caption}</p>
    </div>
  )
}
