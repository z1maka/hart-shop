import type { StreetCandidate } from '@/features/shipping/model/pickup-directory'

// A street of the carrier's courier directory — the one a waybill's address
// is saved against.
export type DirectoryStreet = {
  readonly ref: string
  readonly description: string
  readonly typeLabel: string
}

// Type words people write before or after the name; the directory keeps the
// type apart, and a name search with it finds nothing.
const STREET_TYPE_WORDS: ReadonlySet<string> = new Set([
  'вул',
  'вулиця',
  'ул',
  'улица',
  'просп',
  'проспект',
  'пр',
  'пр-т',
  'пров',
  'провулок',
  'пер',
  'переулок',
  'бул',
  'бульв',
  'бульвар',
  'пл',
  'площа',
  'площадь',
  'шосе',
  'узвіз',
  'наб',
  'набережна',
  'туп',
  'тупик',
  'майдан',
  'алея',
  'проїзд',
])

// Words of the door, not of the street: «буд. 12», «кв 5».
const DOOR_WORDS: ReadonlySet<string> = new Set(['буд', 'будинок', 'д', 'дом', 'кв', 'квартира'])

const HAS_DIGIT = /\d/
const HAS_LETTER = /\p{L}/u

// What the admin or the buyer typed, as a name search: no type words, no
// house or flat. A name may start with a number («8 Березня»), so only a
// number after the first word ends it.
export function streetSearchTerm(typed: string): string {
  const words = typed
    .replace(/[.,;:()«»"]/g, ' ')
    .split(/\s+/)
    .filter((word) => word !== '')
    .filter((word) => !STREET_TYPE_WORDS.has(word.toLowerCase()))
  const doorAt = words.findIndex(
    (word, index) =>
      DOOR_WORDS.has(word.toLowerCase()) ||
      (HAS_DIGIT.test(word) && words.slice(0, index).some((before) => HAS_LETTER.test(before))),
  )
  return (doorAt === -1 ? words : words.slice(0, doorAt)).join(' ')
}

// The courier directory finds a street by the start of its name; the part
// before a district or a former name is that start.
export function streetLookupTerm(description: string): string {
  return description.split(/[,(]/)[0]?.trim() ?? ''
}

// One spelling of a type for both directories: «бульвар» and «бул.» alike.
const TYPE_KEYS: Readonly<Record<string, string>> = {
  вулиця: 'вул',
  бульвар: 'бул',
  бульв: 'бул',
  провулок: 'пров',
  площа: 'пл',
  проспект: 'просп',
  набережна: 'наб',
  тупик: 'туп',
  узвіз: 'узв',
  алея: 'ал',
  мікрорайон: 'мкр',
}

function typeKeyOf(label: string): string {
  const bare = label.toLowerCase().replace(/\./g, '').trim()
  return TYPE_KEYS[bare] ?? bare
}

function nameKeyOf(description: string): string {
  return description
    .toLowerCase()
    .replace(/[ʼ’`]/g, "'")
    .replace(/[^\p{L}\p{N}']+/gu, ' ')
    .trim()
}

// The courier directory's entry for a street picked in the settlement
// directory: the same name and the same type — «вул. Шевченка» is not
// «бульвар Шевченка». Null rather than a guess: a wrong street sends the
// courier to the wrong door.
export function matchStreet(
  candidate: StreetCandidate,
  entries: readonly DirectoryStreet[],
): DirectoryStreet | null {
  const matches = entries.filter(
    (entry) =>
      nameKeyOf(entry.description) === nameKeyOf(candidate.description) &&
      typeKeyOf(entry.typeLabel) === typeKeyOf(candidate.typeLabel),
  )
  return matches.length === 1 ? (matches[0] ?? null) : null
}
