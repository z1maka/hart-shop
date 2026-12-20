// How long a piece keeps masking before it comes off to cool down lives in a
// spec row with this label: «До 2 годин» on a poncho, «До 5–6 годин» on a
// Starlink cover. No fabric holds heat for ever, so the owner wants buyers to
// see the limit before they buy (20.12.2026).
export const CONTINUOUS_USE_SPEC_LABEL = 'Безперервна робота'

// The wording the product page puts next to the limit, one per kind of piece.
export const ContinuousUseCopy = {
  Cover: 'cover',
} as const
export type ContinuousUseCopy = (typeof ContinuousUseCopy)[keyof typeof ContinuousUseCopy]

type ContinuousUseCategory = {
  readonly copy: ContinuousUseCopy
  readonly guideSlug: string
}

// Categories whose product pages repeat the limit by the buy button, with the
// guide on taking the piece off, cooling it and swapping in a second one.
export const CONTINUOUS_USE_CATEGORIES: Readonly<Record<string, ContinuousUseCategory>> = {
  'chokhly-dlya-starlink': {
    copy: ContinuousUseCopy.Cover,
    guideSlug: 'skilky-hodyn-trymaty-chokhol-na-starlink',
  },
}
