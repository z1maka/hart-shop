import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { guidesForProduct } from '@/content/guides'

// Under the description: the guides that answer the questions a buyer of
// this product asks, so readers and crawlers reach them from the product.
export async function ProductGuideLinks({
  productSlug,
  categorySlug,
}: {
  readonly productSlug: string
  readonly categorySlug: string
}) {
  const guides = guidesForProduct(productSlug, categorySlug)
  if (guides.length === 0) return null

  const t = await getTranslations('guides')

  return (
    <nav aria-label={t('productTitle')} className="mt-7">
      <p className="mb-2 text-body font-semibold text-ink">{t('productTitle')}</p>
      <ul className="grid gap-1.5">
        {guides.map((guide) => (
          <li key={guide.slug}>
            <Link
              href={`/guides/${guide.slug}/`}
              className="text-body font-medium text-accent underline-offset-4 hover:underline"
            >
              {guide.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
