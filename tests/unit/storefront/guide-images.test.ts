import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { GUIDES } from '@/content/guides'

describe('guide images', () => {
  it.each(GUIDES.map((guide) => [guide.slug, guide.image] as const))(
    'gives %s a photo that ships with the site and is described',
    (_slug, image) => {
      expect(existsSync(path.join(process.cwd(), 'public', image.url))).toBe(true)
      expect(image.alt).not.toBe('')
    },
  )

  it('never repeats a photo, so each guide is told apart in search', () => {
    const urls = GUIDES.map((guide) => guide.image.url)

    expect(new Set(urls).size).toBe(urls.length)
  })
})
