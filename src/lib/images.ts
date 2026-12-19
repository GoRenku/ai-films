// Smaller WebP copies of the credited artwork in public/media, for cards and thumbnails.
// scripts/responsive-images.mjs writes them into dist/media/_w/<width>/<file>.webp after each build,
// and the build validation fails if a srcset names a copy that is missing. `astro dev` serves public/ as is,
// where no copies exist, so dev pages use the original image only.
export const VARIANT_WIDTHS = [480, 800] as const;
const RASTER = /^\/media\/[^/]+\.(?:jpe?g|png|webp)$/i;

/** "…480.webp 480w, …800.webp 800w", or undefined for images that have no copies (SVG, outside /media/) and in dev. */
export function srcsetOf(src?: string) {
  if (import.meta.env.DEV || !src || !RASTER.test(src)) return undefined;
  const name = src.slice('/media/'.length);
  return VARIANT_WIDTHS.map((w) => `/media/_w/${w}/${name}.webp ${w}w`).join(', ');
}
/** Card-sized images: one column on phones, about 270–400 px in the grids and rails. */
export const CARD_SIZES = '(max-width: 600px) 92vw, 400px';
