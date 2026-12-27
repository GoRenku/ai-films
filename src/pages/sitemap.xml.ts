import type { APIRoute } from 'astro';
import { catalog } from '../lib/catalog';
import { guides } from '../lib/guides';
import { hubs } from '../lib/hubs';
import { fileDates, newest } from '../lib/lastmod';
import { escapeXml } from '../lib/xml';

const file = (collection: string, id: string) => `content/${collection}/${id}.md`;

export const GET: APIRoute = async ({ site }) => {
  const { films, artists, festivals, updates, episodesOf, filmsBy } = await catalog();
  const allGuides = await guides();
  const everything = newest(...fileDates().keys());
  const filmsDate = (list: typeof films) => newest(...list.map((f) => file('films', f.id)));
  // Each URL with the date its own source last changed; list pages take their newest entry's.
  const entries: [string, string | undefined][] = [
    ['/', everything],
    ['/films/', filmsDate(films)],
    ['/artists/', newest(...artists.map((a) => file('artists', a.id)))],
    ['/festivals/', newest(...festivals.map((f) => file('festivals', f.id)))],
    ['/guides/', newest(...allGuides.map((g) => file('guides', g.id)))],
    ['/journal/', newest(...updates.map((u) => file('updates', u.id)))],
    ['/about/', newest('src/pages/about.astro')],
    ['/privacy/', newest('src/pages/privacy.astro')],
    ...(await hubs()).map((h): [string, string | undefined] => [h.href, filmsDate(h.films)]),
    ...films.map((f): [string, string | undefined] => [`/films/${f.id}/`, newest(file('films', f.id))]),
    ...films.flatMap((f) => episodesOf(f).filter((e) => e.href && !e.film).map((e): [string, string | undefined] => [e.href!, newest(file('films', f.id))])),
    ...artists.map((a): [string, string | undefined] => [`/artists/${a.id}/`, newest(file('artists', a.id), ...filmsBy(a.id).map((f) => file('films', f.id)))]),
    ...festivals.map((f): [string, string | undefined] => [`/festivals/${f.id}/`, newest(file('festivals', f.id))]),
    ...allGuides.map((g): [string, string | undefined] => [g.href, newest(file('guides', g.id))]),
    ...updates.map((u): [string, string | undefined] => [`/journal/${u.id}/`, newest(file('updates', u.id))]),
  ];
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(([path, date]) => `  <url><loc>${escapeXml(new URL(path, site).href)}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}</url>`),
    '</urlset>',
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
