import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/env', () => ({ env: {} }))
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn() } }))

import { hashForConversionsApi } from '@/lib/meta-capi'

describe('hashForConversionsApi', () => {
  it('sends the lower-case SHA-256 hex digest Meta matches on', () => {
    expect(hashForConversionsApi('380671234567')).toBe(
      '240406bc84a49ab3469b6ac78b8475a2f15cd6ffb8de40693216bb370aab4529',
    )
  })
})
