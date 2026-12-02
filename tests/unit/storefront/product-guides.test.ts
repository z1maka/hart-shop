import { describe, expect, it } from 'vitest'
import { guidesForProduct } from '@/content/guides'

const slugsOf = (guides: readonly { slug: string }[]) => guides.map((guide) => guide.slug)

describe('guidesForProduct', () => {
  it('points the self-cooling Starlink cover at the overheating guide', () => {
    const guides = guidesForProduct(
      'samookholodzhuvalnyi-chokhol-na-starlink-z-3d-sitkoiu-osinnii',
      'chokhly-dlya-starlink',
    )

    expect(slugsOf(guides)).toContain('chy-perehrivaietsia-starlink-u-chokhli')
  })

  it('links at most three guides however many name the product', () => {
    const guides = guidesForProduct('antydronove-poncho-z-molle-4-shary', 'anti-dronovi-nakidki')

    expect(guides.length).toBeGreaterThan(0)
    expect(guides.length).toBeLessThanOrEqual(3)
  })

  it("gives a product no guide names its category's lead guide", () => {
    const guides = guidesForProduct('antyteploviziynyi-chokhol-na-acasom-roc-4', 'chokhly-dlya-starlink')

    expect(slugsOf(guides)).toEqual(['chokhol-dlya-starlink-navishcho-i-yakyi'])
  })

  it('links nothing from a category without guides', () => {
    expect(guidesForProduct('noshi-savior-olyva', 'noshi')).toEqual([])
  })
})
