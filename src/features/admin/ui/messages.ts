import type { ActionError } from '@/lib/action-result'

// The panel speaks Russian, the domain speaks codes: a service throwing
// ProductSlugTakenError must not put an English sentence on this screen.
const MESSAGES: Record<string, string> = {
  UNAUTHORIZED: 'Сессия закончилась — войдите заново.',
  FORBIDDEN: 'Недостаточно прав для этого действия.',
  VALIDATION_FAILED: 'Проверьте заполненные поля.',
  STALE_FORM:
    'Эта вкладка открыта до обновления сайта — перезагрузите страницу и сохраните ещё раз.',
  CATEGORY_SLUG_TAKEN: 'Такой адрес категории уже занят.',
  PRODUCT_SLUG_TAKEN: 'Такой адрес товара уже занят.',
  PRODUCT_SKU_TAKEN: 'Такой артикул уже используется.',
  PRODUCT_NOT_FOUND: 'Товар не найден.',
  UNSUPPORTED_IMAGE: 'Файл не подходит: нужен JPEG, PNG, WebP или AVIF до 4 МБ.',
  RATE_LIMITED: 'Слишком много попыток. Подождите минуту и повторите.',
  ORDER_NOT_FOUND: 'Заказ не найден.',
  IMAGE_NOT_FOUND: 'Это фото уже удалено — обновите страницу.',
  VIDEO_NOT_FOUND: 'Это видео уже убрано — обновите страницу.',
  ORDER_TRANSITION_INVALID: 'Такой переход статуса невозможен — обновите страницу.',
  CATEGORY_ORDER_STALE: 'Список категорий изменился — обновите страницу и перетащите снова.',
  CARRIER_UNAVAILABLE: 'Нова Пошта не отвечает. Подождите минуту и повторите.',
  CARRIER_ANSWER_MALFORMED:
    'Нова Пошта ответила неожиданно. Проверьте кабинет: накладная могла создаться — не повторяйте, пока не проверите.',
  PICKUP_POINT_NOT_FOUND:
    'Отделения из заказа нет в справочнике Новой Почты — возможно, оно закрылось. Уточните у покупателя.',
  WAYBILL_NOT_ISSUABLE: 'Для этого заказа накладную нужно создать в кабинете Новой Почты.',
  WAYBILL_ALREADY_ISSUED: 'У заказа уже есть накладная — обновите страницу.',
  WAYBILL_LOCKED: 'Посылка уже у Новой Почты: накладную можно отменить только в кабинете.',
  WAYBILL_MISSING: 'У заказа нет накладной — обновите страницу.',
  WAYBILL_NOT_EDITABLE:
    'Посылка уже у Новой Почты: сумму наложки теперь меняют только заявкой в кабинете Новой Почты.',
  WAYBILL_NOT_AT_CARRIER:
    'Новая Почта не нашла эту накладную: возможно, её удалили в кабинете или перенесли дату отправки. Проверьте кабинет и обновите страницу.',
  WAYBILL_EDITED_IN_CABINET:
    'В накладной в кабинете добавлены упаковка или особый груз — сумму контроля оплаты измените там же, в кабинете.',
  PREPAYMENT_CHANGED:
    'Предоплату только что изменили в другой вкладке. Обновите страницу и сохраните сумму ещё раз — тогда и ТТН получит её.',
  PREPAYMENT_NOT_COD: 'Предоплата бывает только у заказа с наложенным платежом.',
  PREPAYMENT_COVERS_TOTAL:
    'Предоплата должна быть меньше суммы заказа: если покупатель оплатил всё, наложенный платёж не нужен.',
  RETURN_NOT_OPEN: 'Этот возврат уже в архиве — обновите страницу.',
  WAYBILL_ORDER_CLOSED:
    'Заказ уже отправлен или отменён — накладная ему не нужна. Обновите страницу.',
  CARRIER_ACCOUNT_UNAVAILABLE:
    'Этот кабинет отключён, удалён или для него не выбран склад отправки — выберите другой или проверьте «Настройки → Новая Почта».',
  BANK_ACCOUNT_NOT_FOUND: 'Счёт не найден — обновите страницу.',
  BANK_ACCOUNT_IBAN_TAKEN: 'Счёт с таким IBAN уже есть в списке.',
  BANK_ACCOUNT_ACTIVE: 'Этот счёт показывается на сайте — сначала сделайте активным другой.',
  TRACKING_FROM_WAYBILL:
    'Номер выдан Новой Почтой при создании накладной. Чтобы изменить его, удалите накладную.',
  ORDER_EDIT_CLOSED: 'Заказ уже отправлен или закрыт — его состав больше не меняется.',
  ORDER_EDIT_WAYBILL:
    'У заказа есть накладная или трек-номер. Чтобы поменять состав, сначала удалите накладную (в ней вес и сумма наложки) или сотрите трек-номер, введённый вручную.',
  ORDER_EDIT_CARD:
    'Заказ оплачивается картой: сумму в эквайринге не изменить. Добавку оформите отдельным заказом.',
  ORDER_EDIT_PAID:
    'Перевод за этот заказ уже получен — состав оплаченного заказа не меняется. Добавку оформите отдельным заказом.',
  ORDER_EDIT_EMPTY:
    'В заказе должен остаться хотя бы один товар. Чтобы отменить заказ, смените статус на «Отменён».',
  OUT_OF_STOCK: 'Столько нет на складе — проверьте остаток в карточке товара.',
  VARIANT_NOT_FOUND: 'Этого варианта уже нет в продаже — выберите другой.',
  DROP_PRICE_MISSING:
    'У товара нет цены дропшиппера — впишите её в карточке товара или укажите свою цену строки.',
  RESELLER_NOT_FOUND: 'Партнёр не найден или отключён — обновите страницу.',
  PAYMENT_SWITCH_CLOSED: 'Заказ уже отправлен или закрыт — способ оплаты больше не меняется.',
  PAYMENT_SWITCH_WAYBILL:
    'На заказ создана накладная с суммой к оплате — сначала удалите её или сотрите трек-номер.',
  PAYMENT_SWITCH_CARD: 'Заказ оплачивается картой через эквайринг — способ оплаты не меняется.',
  PAYMENT_SWITCH_PAID: 'Оплата уже получена — способ оплаты не меняется.',
  PAYMENT_SWITCH_PARTNER: 'Заказ партнёра всегда оплачивается по счёту.',
  CHAT_SALE_PARTNER: 'Заказ партнёра — продажа партнёра, источник не меняется.',
  CHAT_SALE_GOOGLE_CLICK:
    'Заказ пришёл с клика по рекламе Google и уже отправлен в Google Ads — источник не меняется.',
  PAYMENT_ROUTE_UNAVAILABLE:
    'Не выбран активный счёт для оплаты — включите его в «Настройки → Реквизиты».',
  INVOICE_NOT_FOUND: 'Счёт не найден — обновите страницу.',
  DELIVERY_NOTE_NOT_FOUND: 'Видаткова накладная не найдена — обновите страницу.',
  DELIVERY_NOTE_NOT_ISSUABLE:
    'Видаткову накладную для этого заказа создать нельзя: он не на оплату по счёту, закрыт или накладная уже есть. Обновите страницу.',
  DELIVERY_NOTE_NUMBER_TAKEN:
    'Накладная с таким номером уже есть (аннулированные тоже занимают номер) — впишите другой.',
  SETTLEMENT_NOT_FOUND: 'Акт не найден — обновите страницу.',
  SETTLEMENT_ORDERS_CHANGED:
    'Пока страница была открыта, один из заказов попал в другой акт, вернулся или потерял цену цеха. Обновите страницу и создайте акт ещё раз.',
  SETTLEMENT_FEE_MISSING:
    'Не указана комиссия Новой Почты за наложенный платёж — задайте её на странице расчётов.',
  SETTLEMENT_CLOSED: 'Этот акт уже оплачен — его нельзя изменить или удалить.',
  SETTLEMENT_HAS_RETURNS:
    'Заказ из этого акта уже вернули, и возврат вычтен в другом акте — без этого акта возврат вычел бы то, что никто не начислял. Акт не удалить: отметьте его оплату.',
  INVOICE_NOT_ISSUABLE:
    'Счёт для этого заказа выставить нельзя: он не на оплату по счёту, закрыт или счёт уже выставлен. Обновите страницу.',
}

// The carrier says in its own words what is wrong — a phone it does not
// like, a branch that no longer takes parcels — and that is more useful to
// the admin than any sentence of ours.
const CARRIER_REJECTED_CODE = 'CARRIER_REJECTED'
const CARRIER_REJECTED_WITHOUT_REASON =
  'Нова Пошта отклонила запрос без объяснения — проверьте данные в кабинете.'

const FALLBACK = 'Что-то пошло не так. Попробуйте ещё раз.'

// Validation errors carry the offending field name so the panel can point at
// it; anything unrecognised falls back to the generic sentence.
const FIELD_LABELS: Record<string, string> = {
  dropPrice: 'Цена дропшиппера',
  resellerId: 'Партнёр',
  resellerOrderRef: 'Номер заказа у партнёра',
  agreedPrice: 'Своя цена строки',
  fullName: 'ПІБ получателя',
  contactName: 'Контактное лицо',
  email: 'Email',
  legalAddress: 'Юридический адрес',
  payoutIban: 'IBAN для выплат',
  contractRef: 'Договор',
  note: 'Заметка',
  buyerName: 'Покупатель — как в счёте',
  validUntil: 'Действителен до',
  number: 'Номер',
  issuedOn: 'Дата',
  payeeIban: 'Продавец',
  pickupPoint: 'Отделение',
  lines: 'Товары',
  sku: 'Артикул',
  slug: 'Адрес страницы',
  title: 'Название на витрине',
  shortTitle: 'Короткое название для списков',
  seoTitle: 'Заголовок в Google',
  seoDescription: 'Описание в Google',
  description: 'Описание на витрине',
  categoryId: 'Категория',
  googleProductCategory: 'Категория Google',
  price: 'Обычная цена',
  salePrice: 'Цена со скидкой',
  wholesalePrice: 'Оптовая цена',
  wholesaleMinQty: 'Опт от, шт',
  weight: 'Вес',
  weightKg: 'Вес',
  layers: 'Слоёв ткани',
  summary: 'Краткое описание',
  variantColor: 'Первый цвет',
  variantStock: 'Остаток',
  variantCover: 'Фото варианта',
  name: 'Название',
  position: 'Позиция в хедере',
  trackingUrl: 'Ссылка на отслеживание',
  weightGrams: 'Вес посылки (от 0,1 до 30 кг)',
  firstName: 'Имя получателя',
  lastName: 'Фамилия получателя',
  phone: 'Телефон получателя',
  pointRef: 'Отделение',
  settlementName: 'Город',
  cityRef: 'Город',
  cityName: 'Город',
  streetRef: 'Улица',
  streetName: 'Улица',
  house: 'Дом',
  flat: 'Квартира',
  cargoDescription: 'Описание груза',
  prepaidHryvnias: 'Предоплата',
  quantity: 'Количество',
  recipient: 'Получатель',
  iban: 'IBAN — 29 символов, начинается с UA',
  taxId: 'ИНН / ЕДРПОУ — 8 или 10 цифр',
  bankName: 'Банк',
  bankEdrpou: 'ЕДРПОУ банка — 8 цифр',
}

export function errorText(error: ActionError): string {
  const field = FIELD_LABELS[error.message]
  if (field) return `Проверьте поле «${field}»${error.hint ? `: ${error.hint}` : '.'}`
  if (error.code === CARRIER_REJECTED_CODE) {
    return error.message
      ? `Нова Пошта отклонила запрос: ${error.message}`
      : CARRIER_REJECTED_WITHOUT_REASON
  }

  return MESSAGES[error.code] ?? FALLBACK
}
