import { describe, expect, it, vi } from 'vitest'
import { readOrIssueVisitorId } from '@/features/analytics/visitor-cookie'

type Store = Parameters<typeof readOrIssueVisitorId>[0]

const KNOWN_ID = '0b9f2c1e-7d4a-4c3b-9a8e-1f2d3c4b5a69'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function storeWith(value: string | undefined) {
  const set = vi.fn()
  const store = {
    get: () => (value === undefined ? undefined : { value }),
    set,
  } as unknown as Store
  return { store, set }
}

describe('readOrIssueVisitorId', () => {
  it('keeps the id the browser already has', () => {
    const { store, set } = storeWith(KNOWN_ID)

    expect(readOrIssueVisitorId(store)).toBe(KNOWN_ID)
    expect(set).not.toHaveBeenCalled()
  })

  it('issues a random id for a year to a browser without one', () => {
    const { store, set } = storeWith(undefined)

    const issued = readOrIssueVisitorId(store)

    expect(issued).toMatch(UUID_PATTERN)
    expect(set).toHaveBeenCalledWith(
      'hart_visitor',
      issued,
      expect.objectContaining({ path: '/', sameSite: 'lax', maxAge: 31_536_000 }),
    )
  })

  it('replaces a value that is not an id it issued', () => {
    const { store, set } = storeWith('<script>')

    expect(readOrIssueVisitorId(store)).toMatch(UUID_PATTERN)
    expect(set).toHaveBeenCalledOnce()
  })
})
