import {
  CONTINUOUS_USE_SPEC_LABEL,
  FEED_HIDDEN_CONTINUOUS_USE_CATEGORY_SLUGS,
} from '@/config/continuous-use'

type SpecRow = {
  readonly label: string
  readonly value: string
}

// The spec rows a feed may carry: the work-time limit stays out where the
// owner keeps it to the product page.
export function feedSpecsOf<T extends SpecRow>(
  specs: readonly T[],
  categorySlug: string,
): readonly T[] {
  if (!FEED_HIDDEN_CONTINUOUS_USE_CATEGORY_SLUGS.includes(categorySlug)) return specs
  return specs.filter((spec) => spec.label !== CONTINUOUS_USE_SPEC_LABEL)
}
