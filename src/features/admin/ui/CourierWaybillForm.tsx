'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent, useRef, useState, useTransition } from 'react'
import {
  findAdminStreetsAction,
  issueCourierWaybillAction,
  resolveAdminStreetAction,
} from '@/features/admin/actions/order-actions'
import {
  Chosen,
  CitySearch,
  Options,
  SEARCH_DEBOUNCE_MS,
  SearchInput,
  settlementLabel,
} from '@/features/admin/ui/AdminPointPicker'
import { errorText } from '@/features/admin/ui/messages'
import { useLatestRequest } from '@/features/admin/ui/use-latest-request'
import { defaultSenderId, issueButtonLabel } from '@/features/admin/model/waybill-sender'
import { prepaidInput, typedPrepaidCents } from '@/features/admin/model/prepayment-input'
import { kopiykasToHryvnias } from '@/features/admin/model/product-form'
import { WaybillSenderPicker } from '@/features/admin/ui/WaybillSenderPicker'
import {
  initialWeightKg,
  issuedNotice,
  MoneyRows,
  NO_ANSWER_TEXT,
  NoticeLine,
  ParcelFields,
  PrepaymentField,
  Row,
  weightKgToGrams,
  type Notice,
} from '@/features/admin/ui/waybill-form-parts'
import type { AdminWaybillView } from '@/features/orders'
import type { Settlement, Street, StreetCandidate } from '@/features/shipping'
import { Button } from '@/components/ui/Button'
import { inputClassName } from '@/components/ui/Field'
import { isUaPhoneComplete, maskUaPhone, UaPhoneField } from '@/components/ui/UaPhoneField'
import { cn } from '@/lib/utils'

const MIN_STREET_SEARCH_LENGTH = 2
// Matches the admin action's limits.
const NAME_MAX_LENGTH = 60
const HOUSE_MAX_LENGTH = 20

type CourierWaybillFormProps = {
  readonly orderId: string
  readonly waybill: AdminWaybillView
}

// A courier order's waybill: the buyer typed the address as free text, so
// the admin confirms it against the carrier's own city and street directory.
// The form opens already searching for what the buyer typed.
export function CourierWaybillForm({ orderId, waybill }: CourierWaybillFormProps) {
  const router = useRouter()
  const [firstName, setFirstName] = useState(waybill.recipient.firstName)
  const [lastName, setLastName] = useState(waybill.recipient.lastName)
  const [phone, setPhone] = useState(maskUaPhone(waybill.recipient.phone))
  const [settlement, setSettlement] = useState<Settlement | null>(null)
  const [street, setStreet] = useState<Street | null>(null)
  const [house, setHouse] = useState('')
  const [flat, setFlat] = useState('')
  const [weightKg, setWeightKg] = useState(initialWeightKg(waybill.weightGrams))
  const [description, setDescription] = useState(waybill.description)
  const [senderId, setSenderId] = useState(defaultSenderId(waybill.senders))
  const [prepaid, setPrepaid] = useState(prepaidInput(waybill.payment.prepaidCents))
  const [notice, setNotice] = useState<Notice | null>(null)
  const [isPending, startTransition] = useTransition()

  const { isPrepaymentOpen, totalCents } = waybill.payment
  const prepaidCents = isPrepaymentOpen ? typedPrepaidCents(prepaid, totalCents) : null
  const isComplete =
    [firstName, lastName, house, weightKg, description].every((value) => value.trim() !== '') &&
    isUaPhoneComplete(phone) &&
    settlement !== null &&
    street !== null &&
    (!isPrepaymentOpen || prepaidCents !== null)

  function issue() {
    if (!settlement || !street) return
    setNotice(null)
    startTransition(async () => {
      const result = await issueCourierWaybillAction({
        orderId,
        weightGrams: weightKgToGrams(weightKg),
        cargoDescription: description,
        firstName,
        lastName,
        phone,
        cityRef: settlement.ref,
        cityName: settlement.name,
        streetRef: street.ref,
        streetName: street.name,
        house,
        flat,
        carrierAccountId: senderId,
        prepaidHryvnias: prepaidCents === null ? undefined : kopiykasToHryvnias(prepaidCents),
      }).catch(() => null)
      if (!result) {
        setNotice({ text: NO_ANSWER_TEXT, isError: true })
        return
      }
      if (!result.ok) {
        setNotice({ text: errorText(result.error), isError: true })
        return
      }
      setNotice(issuedNotice(result.data))
      router.refresh()
    })
  }

  return (
    <div className="grid gap-3">
      <WaybillSenderPicker
        senders={waybill.senders}
        branchLabel={waybill.senderBranchLabel}
        chosenId={senderId}
        onChoose={setSenderId}
      />
      <p className="text-[12.5px] leading-relaxed text-muted">
        Курьер на адрес. Покупатель указал: «{waybill.buyerAddress ?? '—'}». Выберите город и улицу
        из подсказок — улицу можно писать как угодно, хоть старым названием.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Имя"
          value={firstName}
          maxLength={NAME_MAX_LENGTH}
          onChange={setFirstName}
        />
        <TextField
          label="Фамилия"
          value={lastName}
          maxLength={NAME_MAX_LENGTH}
          onChange={setLastName}
        />
      </div>
      <UaPhoneField name="courierPhone" label="Телефон" value={phone} onChange={setPhone} />
      {settlement ? (
        <Chosen
          label={settlementLabel(settlement)}
          onChange={() => {
            setSettlement(null)
            setStreet(null)
          }}
        />
      ) : (
        <CitySearch onChoose={setSettlement} initialSearch={waybill.buyerCitySearch} />
      )}
      {settlement ? (
        <StreetField
          settlement={settlement}
          initialSearch={waybill.buyerStreetSearch}
          street={street}
          onChoose={setStreet}
        />
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Дом" value={house} maxLength={HOUSE_MAX_LENGTH} onChange={setHouse} />
        <TextField label="Квартира" value={flat} maxLength={HOUSE_MAX_LENGTH} onChange={setFlat} />
      </div>
      <ParcelFields
        weightKg={weightKg}
        description={description}
        hasProductWeight={waybill.weightGrams > 0}
        onWeightKg={setWeightKg}
        onDescription={setDescription}
      />
      {isPrepaymentOpen ? (
        <PrepaymentField value={prepaid} totalCents={totalCents} onChange={setPrepaid} />
      ) : null}
      <dl className="grid gap-1 text-[13px]">
        {waybill.senderBranchLabel ? (
          <Row label="Откуда" value={waybill.senderBranchLabel} />
        ) : null}
        <Row label="Доставка" value="курьером до двери" />
        <MoneyRows
          payment={waybill.payment}
          prepaidCents={prepaidCents ?? waybill.payment.prepaidCents}
        />
      </dl>
      <Button disabled={isPending || !isComplete} onClick={issue}>
        {isPending ? 'Создаём…' : issueButtonLabel(waybill.senders, senderId)}
      </Button>
      <NoticeLine notice={notice} />
    </div>
  )
}

type StreetFieldProps = {
  readonly settlement: Settlement
  readonly initialSearch: string | null
  readonly street: Street | null
  readonly onChoose: (street: Street | null) => void
}

const NOT_IN_COURIER_DIRECTORY =
  'Этой улицы нет в справочнике адресной доставки Новой Почты. Создайте ТТН в кабинете Новой Почты и впишите номер в поле ТТН заказа.'

// Typed any way — with «вул.», the house number, the words in another order
// or the old name: the carrier's settlement directory finds the street, and
// the pick is checked against the directory a waybill's address uses.
function StreetField({ settlement, initialSearch, street, onChoose }: StreetFieldProps) {
  const [search, setSearch] = useState(initialSearch ?? '')
  const [streets, setStreets] = useState<readonly StreetCandidate[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const beginRequest = useLatestRequest()
  const { addressRef } = settlement
  function searchStreets(value: string) {
    setSearch(value)
    requestStreets(value)
  }

  function requestStreets(value: string) {
    if (timer.current) clearTimeout(timer.current)
    const isLatest = beginRequest()
    if (!addressRef || value.trim().length < MIN_STREET_SEARCH_LENGTH) {
      setStreets([])
      setNotice(addressRef ? null : NOT_IN_COURIER_DIRECTORY)
      return
    }

    timer.current = setTimeout(() => {
      startTransition(async () => {
        const result = await findAdminStreetsAction({ addressRef, search: value }).catch(() => null)
        if (!isLatest()) return
        if (!result?.ok) {
          setNotice(result ? errorText(result.error) : 'Нет ответа от сервера.')
          setStreets([])
          return
        }
        setNotice(result.data.length === 0 ? 'Такой улицы в справочнике нет.' : null)
        setStreets(result.data)
      })
    }, SEARCH_DEBOUNCE_MS)
  }

  function pick(candidate: StreetCandidate) {
    const isLatest = beginRequest()
    setNotice(null)
    startTransition(async () => {
      const result = await resolveAdminStreetAction({ cityRef: settlement.ref, candidate }).catch(
        () => null,
      )
      if (!isLatest()) return
      if (!result?.ok) {
        setNotice(result ? errorText(result.error) : 'Нет ответа от сервера.')
        return
      }
      if (!result.data) {
        setNotice(NOT_IN_COURIER_DIRECTORY)
        return
      }
      onChoose(result.data)
    })
  }

  const searchOnOpen = useEffectEvent(() => {
    if (initialSearch) requestStreets(initialSearch)
  })

  useEffect(() => {
    searchOnOpen()
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  if (street) return <Chosen label={street.name} onChange={() => onChoose(null)} />

  return (
    <div className="grid gap-2">
      <SearchInput
        label="Улица"
        value={search}
        placeholder="Как угодно: «Залізняка», «вул. Громова 12»"
        isBusy={isPending}
        onChange={searchStreets}
      />
      <Options
        entries={streets.map((entry) => ({
          key: entry.key,
          title: entry.name,
          hint: null,
          onPick: () => pick(entry),
        }))}
      />
      {notice && !isPending ? <p className="text-[12.5px] text-muted">{notice}</p> : null}
    </div>
  )
}

type TextFieldProps = {
  readonly label: string
  readonly value: string
  readonly maxLength: number
  readonly onChange: (value: string) => void
}

function TextField({ label, value, maxLength, onChange }: TextFieldProps) {
  return (
    <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-muted">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        className={cn(inputClassName, 'font-normal')}
      />
    </label>
  )
}
