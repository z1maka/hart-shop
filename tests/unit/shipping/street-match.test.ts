import { describe, expect, it } from 'vitest'
import type { StreetCandidate } from '@/features/shipping/model/pickup-directory'
import {
  matchStreet,
  streetLookupTerm,
  streetSearchTerm,
  type DirectoryStreet,
} from '@/features/shipping/model/street-match'

function candidate(typeLabel: string, description: string): StreetCandidate {
  return {
    key: `${typeLabel}-${description}`,
    name: `${typeLabel} ${description}`,
    description,
    typeLabel,
  }
}

function entry(typeLabel: string, description: string): DirectoryStreet {
  return { ref: `ref-${typeLabel}-${description}`, description, typeLabel }
}

describe('streetSearchTerm', () => {
  it('drops the type word and the door', () => {
    expect(streetSearchTerm('вул. Максима Залізняка 169')).toBe('Максима Залізняка')
    expect(streetSearchTerm('Шевченка, 12, кв. 5')).toBe('Шевченка')
    expect(streetSearchTerm('просп. Перемоги буд 3а')).toBe('Перемоги')
    expect(streetSearchTerm('бульвар Шевченка 1/2')).toBe('Шевченка')
  })

  it('keeps a number that opens the name', () => {
    expect(streetSearchTerm('вулиця 8 Березня 5')).toBe('8 Березня')
  })

  it('leaves nothing to search when only a type and a number were typed', () => {
    expect(streetSearchTerm('вул. 12')).toBe('12')
    expect(streetSearchTerm('   ')).toBe('')
  })
})

describe('streetLookupTerm', () => {
  it('takes the name before a district or a former name', () => {
    expect(streetLookupTerm('Залізняка Максима (Громова)')).toBe('Залізняка Максима')
    expect(streetLookupTerm('Шевченка, Біличі')).toBe('Шевченка')
    expect(streetLookupTerm('Хрещатик')).toBe('Хрещатик')
  })
})

describe('matchStreet', () => {
  it('finds a renamed street by its full name', () => {
    const found = matchStreet(candidate('вул.', 'Залізняка Максима (Громова)'), [
      entry('вул.', 'Залізняка Максима (Громова)'),
    ])
    expect(found?.ref).toBe('ref-вул.-Залізняка Максима (Громова)')
  })

  it('tells a street from a lane of the same name', () => {
    const found = matchStreet(candidate('пров.', 'Громова'), [
      entry('вул.', 'Громова'),
      entry('пров.', 'Громова'),
    ])
    expect(found?.ref).toBe('ref-пров.-Громова')
  })

  it('reads «бульвар» and «бул.» as one type', () => {
    const found = matchStreet(candidate('бул.', 'Шевченка'), [entry('бульвар', 'Шевченка')])
    expect(found?.ref).toBe('ref-бульвар-Шевченка')
  })

  it('never hands a boulevard for a street of the same name', () => {
    expect(matchStreet(candidate('вул.', 'Шевченка'), [entry('бульвар', 'Шевченка')])).toBeNull()
  })

  it('matches a district written with a comma or in brackets', () => {
    const found = matchStreet(candidate('вул.', 'Шевченка, Біличі'), [
      entry('вул.', 'Шевченка (Бортничі)'),
      entry('вул.', 'Шевченка (Біличі)'),
    ])
    expect(found?.ref).toBe('ref-вул.-Шевченка (Біличі)')
  })

  it('refuses to guess between two equal entries', () => {
    expect(
      matchStreet(candidate('вул.', 'Громова'), [
        entry('вул.', 'Громова'),
        entry('вул.', 'Громова'),
      ]),
    ).toBeNull()
  })
})
