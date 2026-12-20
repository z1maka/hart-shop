import { describe, expect, it } from 'vitest'
import { CONTINUOUS_USE_SPEC_LABEL } from '@/config/continuous-use'
import { feedSpecsOf } from '@/features/catalog/model/continuous-use'

const STARLINK_CATEGORY = 'chokhly-dlya-starlink'
const PONCHO_CATEGORY = 'anti-dronovi-nakidki'

const specs = [
  { label: 'Тканина', value: 'Оксфорд' },
  { label: CONTINUOUS_USE_SPEC_LABEL, value: 'До 7–8 годин' },
]

describe('feedSpecsOf', () => {
  it('leaves the Starlink covers’ work-time limit on the product page only', () => {
    expect(feedSpecsOf(specs, STARLINK_CATEGORY)).toEqual([{ label: 'Тканина', value: 'Оксфорд' }])
  })

  it('keeps the limit for categories that still send it', () => {
    expect(feedSpecsOf(specs, PONCHO_CATEGORY)).toEqual(specs)
  })
})
