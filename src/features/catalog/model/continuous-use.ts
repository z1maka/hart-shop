import {
  CONTINUOUS_USE_CATEGORIES,
  CONTINUOUS_USE_SPEC_LABEL,
  type ContinuousUseCopy,
} from '@/config/continuous-use'

type SpecRow = {
  readonly label: string
  readonly value: string
}

export type ContinuousUseNotice = {
  readonly limit: string
  readonly copy: ContinuousUseCopy
  readonly guideSlug: string
}

// The notice by the buy button: shown only where the category asks for it and
// the product states its limit, so a product without the spec row stays quiet.
export function continuousUseNoticeOf(
  specs: readonly SpecRow[],
  categorySlug: string,
): ContinuousUseNotice | null {
  const category = CONTINUOUS_USE_CATEGORIES[categorySlug]
  if (!category) return null

  const limit = specs.find((spec) => spec.label === CONTINUOUS_USE_SPEC_LABEL)?.value.trim()
  if (!limit) return null

  return { limit, copy: category.copy, guideSlug: category.guideSlug }
}
