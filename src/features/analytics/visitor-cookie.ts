import { randomUUID } from 'node:crypto'
import type { cookies } from 'next/headers'
import { META_VISITOR_COOKIE } from '@/features/analytics/model/meta-capi'

type CookieStore = Awaited<ReturnType<typeof cookies>>

const VISITOR_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365
const VISITOR_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

// The browser's anonymous visitor id, issued on its first relayed event. Not
// httpOnly: a refusal of ad cookies deletes it from the page (use-consent).
export function readOrIssueVisitorId(store: CookieStore): string {
  const current = store.get(META_VISITOR_COOKIE)?.value
  if (current && VISITOR_ID_PATTERN.test(current)) return current

  const issued = randomUUID()
  store.set(META_VISITOR_COOKIE, issued, {
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: VISITOR_COOKIE_MAX_AGE_SECONDS,
  })
  return issued
}
