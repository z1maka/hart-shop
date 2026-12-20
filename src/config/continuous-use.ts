// How long a piece keeps masking before it comes off to cool down lives in a
// spec row with this label: «До 2 годин» on a poncho, «До 7–8 годин» on a
// Starlink cover.
export const CONTINUOUS_USE_SPEC_LABEL = 'Безперервна робота'

// Categories whose limit stays on the product page only: the owner wants
// buyers to meet it on the site, not as a bare figure in a Merchant ad
// (20.12.2026). Poncho limits keep going to the feed as before.
export const FEED_HIDDEN_CONTINUOUS_USE_CATEGORY_SLUGS: readonly string[] = [
  'chokhly-dlya-starlink',
]
