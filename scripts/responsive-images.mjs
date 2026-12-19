// Writes WebP copies of every raster image in dist/media at the widths in src/lib/images.ts
// (480 and 800 px, never enlarged) to dist/media/_w/<width>/<file>.webp. Runs after astro build.
// sharp comes with Astro (no extra dependency); copies are cached in node_modules/.cache, keyed by size and mtime.
import { createRequire } from "node:module";
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const WIDTHS = [480, 800];
const QUALITY = 78;
const media = join("dist", "media");
// Encoded from public/media, whose modification times stay put between builds.
const originals = join("public", "media");
const cache = join("node_modules", ".cache", "latent-matinee-images");
const sharp = createRequire(createRequire(import.meta.url).resolve("astro/package.json"))("sharp");

const files = readdirSync(originals).filter((name) => /\.(?:jpe?g|png|webp)$/i.test(name));
let made = 0;
const queue = files.flatMap((name) => WIDTHS.map((width) => ({ name, width })));
async function work() {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const { name, width } = job;
    const source = join(originals, name);
    const { size, mtimeMs } = statSync(source);
    const cached = join(cache, String(width), `${name}.${size}-${Math.round(mtimeMs)}.webp`);
    if (!existsSync(cached)) {
      mkdirSync(join(cache, String(width)), { recursive: true });
      await sharp(source).resize({ width, withoutEnlargement: true }).webp({ quality: QUALITY }).toFile(cached);
      made++;
    }
    const out = join(media, "_w", String(width));
    mkdirSync(out, { recursive: true });
    copyFileSync(cached, join(out, `${name}.webp`));
  }
}
await Promise.all(Array.from({ length: 6 }, work));
console.log(`Responsive images: ${files.length} images × ${WIDTHS.length} widths (${made} newly encoded).`);
