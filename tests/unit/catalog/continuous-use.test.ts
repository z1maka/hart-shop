import { describe, expect, it } from 'vitest'
import { CONTINUOUS_USE_SPEC_LABEL, ContinuousUseCopy } from '@/config/continuous-use'
import { continuousUseNoticeOf } from '@/features/catalog/model/continuous-use'

const STARLINK_CATEGORY = 'chokhly-dlya-starlink'
const PONCHO_CATEGORY = 'anti-dronovi-nakidki'

const coverSpecs = [
  { label: 'Тканина', value: 'Оксфорд' },
  { label: CONTINUOUS_USE_SPEC_LABEL, value: 'До 5–6 годин' },
]

describe('continuousUseNoticeOf', () => {
  it('repeats the limit of a Starlink cover with its guide', () => {
    expect(continuousUseNoticeOf(coverSpecs, STARLINK_CATEGORY)).toEqual({
      limit: 'До 5–6 годин',
      copy: ContinuousUseCopy.Cover,
      guideSlug: 'skilky-hodyn-trymaty-chokhol-na-starlink',
    })
  })

  it('stays quiet for a category that does not ask for the notice', () => {
    expect(continuousUseNoticeOf(coverSpecs, PONCHO_CATEGORY)).toBeNull()
  })

  it('stays quiet when the product states no limit', () => {
    expect(continuousUseNoticeOf([{ label: 'Тканина', value: 'Оксфорд' }], STARLINK_CATEGORY)).toBeNull()
  })

  it('stays quiet when the limit is blank', () => {
    expect(
      continuousUseNoticeOf([{ label: CONTINUOUS_USE_SPEC_LABEL, value: '  ' }], STARLINK_CATEGORY),
    ).toBeNull()
  })
})
