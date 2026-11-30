import type { UnshippedSheetView } from '@/features/orders'

const cell = 'py-1.5 pr-2'

// The list the workshop gets: every box with a waybill Nova Poshta has not
// taken yet, oldest first, with the name on its label and what is inside by
// the workshop's own names (owner, 30.11.2026).
export function UnshippedOrdersSheet({ sheet }: { readonly sheet: UnshippedSheetView }) {
  return (
    <article className="mx-auto w-full max-w-[210mm] bg-white p-8 text-[12.5px] text-black shadow-float print:max-w-none print:p-0 print:shadow-none">
      <header className="mb-5">
        <h1 className="text-[18px] font-bold">Не отправленные заказы</h1>
        <p className="mt-1">
          ТТН создана, а Новая Почта посылку ещё не приняла · на {sheet.takenAtLabel} · заказов:{' '}
          {sheet.rows.length}
        </p>
        <p className="mt-0.5 text-[11.5px] text-neutral-600">
          Сначала самые давние. «Ждёт» — дней с оформления заказа.
        </p>
      </header>

      {sheet.rows.length === 0 ? (
        <p>Все заказы с ТТН уже у Новой Почты.</p>
      ) : (
        <table className="w-full border-collapse text-left text-[11.5px]">
          <thead>
            <tr className="border-y border-black">
              <th className={`w-8 ${cell} font-semibold`}>№</th>
              <th className={`${cell} font-semibold`}>Заказ</th>
              <th className={`${cell} font-semibold`}>ФИО</th>
              <th className={`${cell} font-semibold`}>Что в посылке</th>
              <th className={`${cell} font-semibold`}>ТТН</th>
              <th className={`${cell} font-semibold`}>Заказ от</th>
              <th className="py-1.5 font-semibold">Ждёт</th>
            </tr>
          </thead>
          <tbody>
            {sheet.rows.map((row, index) => (
              <tr key={row.id} className="border-b border-neutral-300 align-top">
                <td className={cell}>{index + 1}</td>
                <td className={`${cell} whitespace-nowrap`}>{row.orderNumber}</td>
                <td className={cell}>{row.recipient || '—'}</td>
                <td className={cell}>{row.itemsLabel}</td>
                <td className={`${cell} whitespace-nowrap`}>{row.trackingNumber}</td>
                <td className={`${cell} whitespace-nowrap`}>{row.placedOnLabel}</td>
                <td className="py-1.5 whitespace-nowrap">{row.waitingLabel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {sheet.isCapped ? (
        <p className="mt-3 text-[11px] text-neutral-600">
          Показаны первые {sheet.rows.length}: остальные — в списке заказов админки.
        </p>
      ) : null}
    </article>
  )
}
