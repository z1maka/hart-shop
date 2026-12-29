// The photo of each category's tile on the catalogue page, by category slug.
// The files live in public/categories, 4:3. A category without a file here
// still gets its tile, on a plain dark ground.
//
// Made from the shop's own product photos: ponchos, Starlink covers, tents
// and snow suits. The other five are generated and show the kind of gear, not
// a model on sale: the bought-in goods' photos stay out (see
// config/merchant-feed.ts), and the shop has none of its own yet. Replacing
// one is a new file under the same name.
//
// `focus` is the object-position that keeps a face in the low, wide crop.
type CategoryTilePhoto = { readonly url: string; readonly focus?: string }

export const CATEGORY_TILE_PHOTOS: Readonly<Record<string, CategoryTilePhoto>> = {
  'anti-dronovi-nakidki': {
    url: '/categories/anti-dronovi-nakidki.webp',
    focus: '50% 3%',
  },
  'chokhly-dlya-starlink': { url: '/categories/chokhly-dlya-starlink.webp' },
  'antyteploviziyni-tenty': { url: '/categories/antyteploviziyni-tenty.webp' },
  maskhalaty: { url: '/categories/maskhalaty.webp', focus: '50% 0%' },
  'sholomi-bronepliti': { url: '/categories/sholomi-bronepliti.webp' },
  'navushniki-taktichni-kreplenya': { url: '/categories/navushniki-taktichni-kreplenya.webp' },
  ryukzaki: { url: '/categories/ryukzaki.webp' },
  noshi: { url: '/categories/noshi.webp' },
  'taktichna-forma': { url: '/categories/taktichna-forma.webp' },
}
