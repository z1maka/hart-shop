import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Suspense } from 'react'
import { JsonLd } from '@/components/JsonLd'
import { getActiveBankAccount } from '@/features/billing'
import { getTranslations } from 'next-intl/server'
import { ABOUT_COLLAGE } from '@/config/about'
import { COMPANY, SELLER_REGISTRY_LINKS } from '@/config/company'
import { isAccountHeldBy } from '@/config/requisites'
import { organizationJsonLd, webPageJsonLd } from '@/lib/seo'
import { cn } from '@/lib/utils'

// A quarter of the hero: half a column (two columns from 772px in the 1440px
// shell, 28px page padding, 36px gap) less the 10px gap between tiles.
const COLLAGE_TILE_SIZES =
  '(min-width: 1440px) 332px, (min-width: 772px) calc(25vw - 28px), calc(50vw - 33px)'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('meta')

  return {
    title: t('about.title'),
    description: t('about.description'),
    alternates: {
      // Canonical mirrors the indexed WordPress URL, trailing slash included.
      canonical: '/about-us/',
    },
  }
}

const FACT_KEYS = ['founded', 'production', 'model', 'range'] as const
const SHORT_FACT_KEYS: ReadonlySet<string> = new Set(['founded', 'production'])

const BLOCK_KEYS = ['started', 'inHouse', 'designed', 'euRange'] as const

export default async function AboutPage() {
  const [t, metaT] = await Promise.all([getTranslations('about'), getTranslations('meta')])

  return (
    <div>
      <JsonLd
        data={[
          organizationJsonLd(),
          webPageJsonLd({
            kind: 'AboutPage',
            path: '/about-us/',
            name: metaT('about.title'),
            description: metaT('about.description'),
          }),
        ]}
      />
      <section className="grid grid-cols-[repeat(auto-fit,minmax(min(340px,100%),1fr))] items-center gap-9 px-7 py-12">
        <div>
          <p className="mb-4 text-small font-medium text-khaki-ink">{t('badge')}</p>
          <h1 className="mb-4 max-w-[19ch] font-display text-[clamp(2rem,4.2vw,3rem)] leading-[1.04] font-semibold text-balance text-ink">
            {t('title')}
          </h1>
          <p className="max-w-[56ch] text-body leading-relaxed text-pretty text-muted">
            {t('lead')}
          </p>

          {/* Dark tiles on a 1px seam, as the design draws the facts; the
              short ones read as Oswald figures, the long ones as text. */}
          <dl className="mt-7 grid grid-cols-1 gap-px overflow-hidden rounded-card bg-dark-line min-[420px]:grid-cols-2">
            {FACT_KEYS.map((key) => (
              <div key={key} className="bg-header p-4">
                <dt className="text-caption text-on-dark-muted">{t(`facts.${key}.label`)}</dt>
                <dd
                  className={
                    SHORT_FACT_KEYS.has(key)
                      ? 'mt-1 font-display text-price font-semibold text-khaki'
                      : 'mt-1 text-small font-semibold text-on-dark'
                  }
                >
                  {t(`facts.${key}.value`)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <ul className="grid aspect-5/4 grid-cols-2 grid-rows-2 gap-2.5">
          {ABOUT_COLLAGE.map((tile) => (
            <li key={tile.key}>
              <Link
                href={tile.href}
                className="group relative block size-full overflow-hidden rounded-card bg-sunken shadow-card"
              >
                <Image
                  src={tile.url}
                  alt={tile.alt}
                  fill
                  sizes={COLLAGE_TILE_SIZES}
                  // The four tiles fill the first screen, and the largest is
                  // the page's LCP: none of them may wait for a scroll.
                  loading="eager"
                  fetchPriority="high"
                  className={cn('object-cover', tile.focus)}
                />
                <span className="absolute bottom-2.5 left-2.5 rounded-control border-l-[3px] border-khaki bg-header px-3 py-1.5 text-meta font-semibold text-on-dark transition-colors group-hover:bg-dark-hover">
                  {t(`collage.${tile.key}`)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-5 px-7 pb-12">
        {BLOCK_KEYS.map((key) => (
          <article key={key} className="rounded-card border border-subtle bg-surface p-6">
            <h2 className="mb-2.5 font-display text-title font-semibold tracking-[0.04em] text-ink">
              {t(`blocks.${key}.heading`)}
            </h2>
            <p className="text-small leading-relaxed text-muted">{t(`blocks.${key}.body`)}</p>
          </article>
        ))}
      </section>

      <section className="px-7 pb-14">
        <div className="rounded-card border border-subtle bg-surface p-6">
          <h2 className="mb-2.5 font-display text-lead font-semibold tracking-[-0.01em] text-ink">
            {t('docsTitle')}
          </h2>
          <p className="max-w-[72ch] text-small leading-relaxed text-muted">{t('docsBody')}</p>
        </div>
      </section>

      <section id="seller" className="scroll-mt-28 px-7 pb-14">
        <div className="rounded-card border border-subtle bg-surface p-6">
          <h2 className="mb-3.5 font-display text-title font-semibold tracking-[0.04em] text-ink">
            {t('sellerTitle')}
          </h2>
          <dl className="grid gap-2 text-small sm:grid-cols-[max-content_1fr] sm:gap-x-6">
            <dt className="text-muted">{t('sellerName')}</dt>
            <dd className="font-medium text-ink">{COMPANY.legalName}</dd>
            <dt className="text-muted">{t('sellerTaxId')}</dt>
            <dd className="text-ink">{COMPANY.taxId}</dd>
            <dt className="text-muted">{t('sellerRegistry')}</dt>
            <dd className="flex flex-wrap gap-x-4 gap-y-1">
              <a
                href={SELLER_REGISTRY_LINKS.record}
                target="_blank"
                rel="noopener"
                className="text-accent hover:underline"
              >
                {t('sellerRegistryRecord')}
              </a>
              <a
                href={SELLER_REGISTRY_LINKS.stateSearch}
                target="_blank"
                rel="noopener"
                className="text-accent hover:underline"
              >
                {t('sellerRegistryLink')}
              </a>
            </dd>
            <Suspense fallback={null}>
              <SellerAccount />
            </Suspense>
            <dt className="text-muted">{t('sellerPhone')}</dt>
            <dd>
              <a href={COMPANY.phoneHref} className="text-accent hover:underline">
                {COMPANY.phone}
              </a>
            </dd>
            <dt className="text-muted">{t('sellerEmail')}</dt>
            <dd>
              <a href={`mailto:${COMPANY.email}`} className="text-accent hover:underline">
                {COMPANY.email}
              </a>
            </dd>
          </dl>
        </div>
      </section>
    </div>
  )
}

// The account the shop invoices to, as the owner set it in the admin; the
// rows are left out until one is stored. The payee is named from the account
// itself: the owner may switch to an account held by another ФОП, and the
// seller's name above must not pass for the account holder.
async function SellerAccount() {
  const [requisites, t] = await Promise.all([getActiveBankAccount(), getTranslations('about')])
  if (!requisites) return null

  return (
    <>
      <dt className="text-muted">{t('sellerPayee')}</dt>
      <dd className="text-ink">
        {requisites.recipient} · {requisites.taxId}
        {!isAccountHeldBy(requisites, COMPANY.taxId) && (
          <p className="mt-1 max-w-[72ch] leading-relaxed text-muted">
            {t('sellerPayeeNote', { payee: requisites.recipient, seller: COMPANY.legalName })}
          </p>
        )}
      </dd>
      <dt className="text-muted">{t('sellerIban')}</dt>
      <dd className="font-mono tracking-[0.02em] break-all text-ink">{requisites.ibanGrouped}</dd>
      <dt className="text-muted">{t('sellerBank')}</dt>
      <dd className="text-ink">
        {requisites.bankName}, {t('sellerMfo')} {requisites.mfo}
      </dd>
    </>
  )
}
