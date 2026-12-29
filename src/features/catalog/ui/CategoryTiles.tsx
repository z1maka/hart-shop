import Image from 'next/image'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { CATEGORY_TILE_PHOTOS } from '@/config/category-tiles'
import type { CategoryView } from '@/features/catalog/queries/get-categories'
import { cn } from '@/lib/utils'

type CategoryTilesProps = {
  readonly categories: readonly Pick<CategoryView, 'slug' | 'name'>[]
}

// Two columns up to 1024px, five from there. The wide first tile takes two
// cells, or an odd number of categories would leave a hole in the last row.
const TILE_IMAGE_SIZES = '(min-width: 1440px) 267px, (min-width: 1024px) 19vw, 50vw'
const WIDE_TILE_IMAGE_SIZES = '(min-width: 1440px) 546px, (min-width: 1024px) 38vw, 100vw'

const DEFAULT_FOCUS = '50% 30%'

// The way into a category from the full list: on a phone the categories
// otherwise sit behind the filter toggle.
export async function CategoryTiles({ categories }: CategoryTilesProps) {
  const t = await getTranslations('shopPage')
  const isFirstWide = categories.length % 2 === 1

  return (
    <nav aria-label={t('categories')} className="mb-7 lg:mb-9">
      <ul className="grid auto-rows-[112px] grid-cols-2 gap-2.5 sm:auto-rows-[150px] lg:grid-cols-5 lg:gap-3">
        {categories.map((category, index) => {
          const isWide = isFirstWide && index === 0
          const photo = CATEGORY_TILE_PHOTOS[category.slug]

          return (
            <li key={category.slug} className={cn(isWide && 'col-span-2')}>
              <Link
                href={`/product-category/${category.slug}/`}
                className="group relative flex h-full items-end overflow-hidden rounded-card bg-header"
              >
                {photo ? (
                  <Image
                    src={photo.url}
                    alt=""
                    fill
                    sizes={isWide ? WIDE_TILE_IMAGE_SIZES : TILE_IMAGE_SIZES}
                    loading="eager"
                    style={{ objectPosition: photo.focus ?? DEFAULT_FOCUS }}
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : null}
                <span
                  aria-hidden
                  className="absolute inset-0 bg-linear-to-t from-header via-header/55 via-35% to-transparent to-75%"
                />
                <span className="relative p-2.5 text-meta leading-tight font-semibold text-on-dark sm:p-3 sm:text-small">
                  {category.name}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
