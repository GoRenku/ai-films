// Search metadata: descriptive titles and descriptions, and schema.org JSON-LD for every page type.
// Google's structured-data guidelines (developers.google.com/search/docs/appearance/structured-data) decide
// what goes in: VideoObject only where the full work plays on the page, no FAQ (retired 2026), no Event for
// festivals (Google needs a physical, ticketed event).
import videoDates from '../../content/video-dates.json';
import { genreGroups, hostOf, minutes, type Artist, type Episode, type Film, type Update } from './catalog';

export const SITE = 'https://latentmatinee.com';
export const SITE_NAME = 'Latent Matinee';
export const abs = (path: string) => new URL(path, SITE).href;

type Json = Record<string, unknown>;
const dates = videoDates as Record<string, string>;

/** ISO 8601 duration from minutes: 3.1 → PT3M6S. */
export function isoDuration(mins?: number) {
  if (!mins) return undefined;
  const total = Math.round(mins * 60);
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s || (!h && !m) ? `${s}S` : ''}`;
}

const FORMAT_NOUN: Record<Film['data']['format'], string> = { 'Short film': 'short film', Feature: 'feature film', Series: 'series', 'Music video': 'music video' };
export const formatNoun = (film: Film) => FORMAT_NOUN[film.data.format];

/** "1895 (2025) — short film by Hadrien Gautrot & Ilia Gerber". */
export const filmTitle = (film: Film, artist: Artist) => `${film.data.title} (${film.data.year}) — ${formatNoun(film)} by ${artist.data.title}`;
export const episodeTitle = (film: Film, episode: Episode, artist: Artist) =>
  `${film.data.title}, ${episode.label}${episode.title ? `: ${episode.title}` : ''} — series by ${artist.data.title}`;

const whereToWatch = (status: Film['data']['status'], watchUrl?: string) =>
  status === 'Watch now' && watchUrl ? `Watch it on ${hostOf(watchUrl)}.` : status === 'Coming soon' ? 'Coming soon.' : status === 'Festival screening' ? 'Shown at festivals.' : status === 'In theaters' ? 'In cinemas.' : '';

/** The editorial line, then the facts a searcher looks for: what it is, who made it, when, how long, where to watch. */
export function filmDescription(film: Film, artist: Artist, length?: string) {
  const d = film.data;
  const facts = [String(d.year), length].filter(Boolean).join(', ');
  const music = d.musician ? ` for ${d.musician}` : '';
  return [d.description, `A ${formatNoun(film)} by ${artist.data.title}${music} (${facts}).`, whereToWatch(d.status, d.watchUrl)].filter(Boolean).join(' ');
}
export function episodeDescription(film: Film, episode: Episode, artist: Artist) {
  const facts = [episode.releasedOn?.slice(0, 4) ?? String(film.data.year), minutes(episode.runtimeMinutes)].filter(Boolean).join(', ');
  return [episode.synopsis ?? film.data.description, `${episode.label} of ${film.data.title}, a series by ${artist.data.title} (${facts}).`, whereToWatch(episode.status, episode.watchUrl)]
    .filter(Boolean)
    .join(' ');
}

// Artists carry no person/studio field; names that read as a company or collective are marked as organisations.
const ORG = / & | and |\b(studios?|labs?|films|pictures|productions|collective|media|agency|team|entertainment|company|works)\b|^\d|\bAI$/i;
export const artistType = (artist: Artist) => (ORG.test(artist.data.title) || /^studio\b/i.test(artist.data.focus) ? 'Organization' : 'Person');
const artistId = (artist: Artist) => `${abs(`/artists/${artist.id}/`)}#maker`;
export const artistRef = (artist: Artist): Json => ({ '@type': artistType(artist), '@id': artistId(artist), name: artist.data.title, url: abs(`/artists/${artist.id}/`) });

const publisher: Json = { '@type': 'Organization', '@id': `${SITE}/#org`, name: SITE_NAME, url: `${SITE}/` };

export function breadcrumbs(trail: [string, string][]): Json {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path) })),
  };
}

const youtubeId = (url?: string) => url?.match(/(?:youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/)([\w-]{11})/)?.[1];

/**
 * A VideoObject for a work that plays in full on its own page. Google requires name, thumbnailUrl and
 * uploadDate; the upload time comes from the YouTube Data API (content/video-dates.json, filled by
 * `node scripts/youtube.mjs upload-dates`). Without a known upload time there is no markup.
 */
export function videoObject(v: { name: string; description: string; watchUrl?: string; image?: string; runtimeMinutes?: number; creator: Json; page: string }): Json | undefined {
  const id = youtubeId(v.watchUrl);
  const uploadDate = id && dates[id];
  if (!id || !uploadDate) return undefined;
  return {
    '@type': 'VideoObject',
    '@id': `${abs(v.page)}#video`,
    name: v.name,
    description: v.description,
    thumbnailUrl: [v.image ? abs(v.image) : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`],
    uploadDate,
    duration: isoDuration(v.runtimeMinutes),
    embedUrl: `https://www.youtube.com/embed/${id}`,
    url: abs(v.page),
    creator: v.creator,
  };
}

const WORK_TYPE: Record<Film['data']['format'], string> = { 'Short film': 'Movie', Feature: 'Movie', Series: 'TVSeries', 'Music video': 'MusicVideoObject' };

/** The work itself, the breadcrumb trail and, where the work plays on the page, its video. */
export function filmJsonLd(film: Film, artist: Artist, episodes: Episode[], start?: Episode): Json[] {
  const d = film.data;
  const page = `/films/${film.id}/`;
  const maker = artistRef(artist);
  const work: Json = {
    '@type': WORK_TYPE[d.format],
    '@id': `${abs(page)}#work`,
    name: d.title,
    url: abs(page),
    description: d.description,
    image: d.image ? abs(d.image) : undefined,
    dateCreated: String(d.year),
    genre: d.genre,
    [WORK_TYPE[d.format] === 'Movie' ? 'director' : 'creator']: maker,
    duration: d.format === 'Series' ? undefined : isoDuration(d.runtimeMinutes),
    byArtist: d.musician ? { '@type': 'MusicGroup', name: d.musician } : undefined,
    numberOfEpisodes: d.format === 'Series' ? episodes.filter((e) => e.status !== 'Coming soon').length : undefined,
    episode:
      d.format === 'Series'
        ? episodes.filter((e) => e.href).map((e) => ({ '@type': 'TVEpisode', name: e.title ?? e.label, episodeNumber: e.number, url: abs(e.href!) }))
        : undefined,
  };
  const playing = d.format === 'Series' ? start : undefined;
  const video =
    d.format === 'Series'
      ? playing && playing.status === 'Watch now' && !playing.film
        ? videoObject({ name: `${d.title}, ${playing.label}${playing.title ? `: ${playing.title}` : ''}`, description: playing.synopsis ?? d.description, watchUrl: playing.watchUrl, image: playing.image ?? d.image, runtimeMinutes: playing.runtimeMinutes, creator: maker, page })
        : undefined
      : d.status === 'Watch now'
        ? videoObject({ name: d.title, description: d.description, watchUrl: d.watchUrl, image: d.image, runtimeMinutes: d.runtimeMinutes, creator: maker, page })
        : undefined;
  if (video) work.subjectOf = { '@id': video['@id'] };
  return [work, breadcrumbs([['Films', '/films/'], [d.title, page]]), ...(video ? [video] : [])];
}

export function episodeJsonLd(film: Film, episode: Episode, artist: Artist): Json[] {
  const page = episode.href!;
  const maker = artistRef(artist);
  const ep: Json = {
    '@type': 'TVEpisode',
    '@id': `${abs(page)}#work`,
    name: episode.title ?? episode.label,
    episodeNumber: episode.number,
    url: abs(page),
    description: episode.synopsis,
    datePublished: episode.releasedOn,
    image: abs(episode.image ?? film.data.image ?? '/favicon.svg'),
    duration: isoDuration(episode.runtimeMinutes),
    partOfSeries: { '@type': 'TVSeries', '@id': `${abs(`/films/${film.id}/`)}#work`, name: film.data.title, url: abs(`/films/${film.id}/`) },
    creator: maker,
  };
  if (!episode.image && !film.data.image) delete ep.image;
  const video =
    episode.status === 'Watch now'
      ? videoObject({ name: `${film.data.title}, ${episode.label}${episode.title ? `: ${episode.title}` : ''}`, description: episode.synopsis ?? film.data.description, watchUrl: episode.watchUrl, image: episode.image ?? film.data.image, runtimeMinutes: episode.runtimeMinutes, creator: maker, page })
      : undefined;
  if (video) ep.subjectOf = { '@id': video['@id'] };
  return [ep, breadcrumbs([['Films', '/films/'], [film.data.title, `/films/${film.id}/`], [episode.label, page]]), ...(video ? [video] : [])];
}

export function artistJsonLd(artist: Artist, films: Film[], image?: string): Json[] {
  const page = `/artists/${artist.id}/`;
  const sameAs = [artist.data.website, artist.data.x?.url].filter(Boolean);
  return [
    {
      ...artistRef(artist),
      alternateName: artist.data.alias,
      description: artist.data.description,
      image: image ? abs(image) : undefined,
      sameAs,
      knowsAbout: artist.data.focus,
      subjectOf: films.map((f) => ({ '@id': `${abs(`/films/${f.id}/`)}#work` })),
    },
    breadcrumbs([['Artists', '/artists/'], [artist.data.title, page]]),
  ];
}

export function journalJsonLd(update: Update, films: Film[]): Json[] {
  const page = `/journal/${update.id}/`;
  const images = films.filter((f) => f.data.image).map((f) => abs(f.data.image!));
  return [
    {
      '@type': 'BlogPosting',
      '@id': `${abs(page)}#article`,
      headline: update.data.title,
      description: update.data.description,
      datePublished: update.data.date,
      url: abs(page),
      mainEntityOfPage: abs(page),
      image: images.length ? images.slice(0, 3) : undefined,
      author: publisher,
      publisher,
      about: films.map((f) => ({ '@id': `${abs(`/films/${f.id}/`)}#work`, name: f.data.title })),
    },
    breadcrumbs([['Journal', '/journal/'], [update.data.title, page]]),
  ];
}

export const websiteJsonLd = (): Json[] => [{ '@type': 'WebSite', '@id': `${SITE}/#site`, name: SITE_NAME, url: `${SITE}/`, publisher }, publisher];

/** A list page: its films as an ItemList pointing at their own pages. */
export function itemListJsonLd(name: string, path: string, films: Film[], trail: [string, string][]): Json[] {
  return [
    {
      '@type': 'CollectionPage',
      name,
      url: abs(path),
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: films.length,
        itemListElement: films.map((f, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`/films/${f.id}/`) })),
      },
    },
    breadcrumbs(trail),
  ];
}

/** A guide: an authored list of films, in the order the page shows them. */
export function guideJsonLd(guide: { title: string; description: string; updated: string; href: string }, films: Film[]): Json[] {
  const [page, trail] = itemListJsonLd(guide.title, guide.href, films, [['Guides', '/guides/'], [guide.title, guide.href]]);
  return [{ ...page, description: guide.description, dateModified: guide.updated, author: publisher, publisher }, trail];
}

/** Drops undefined fields and wraps the nodes in one @graph, safe to put inside a <script> element. */
export function serialiseJsonLd(nodes: Json[]) {
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }, (_, v) => (v === undefined || (Array.isArray(v) && v.length === 0) ? undefined : v));
  return json.replace(/</g, '\\u003c');
}

// Browsing hubs: crawlable pages for each broad genre group and format.
const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const genreHubs = genreGroups.filter((g) => g !== 'Music video').map((g) => ({ name: g, slug: slugify(g) }));
export const genreHref = (genre: string) => (genre === 'Music video' ? '/films/format/music-videos/' : `/films/genre/${slugify(genre)}/`);
export const FORMAT_HUBS = [
  { format: 'Short film', slug: 'shorts', name: 'Short films' },
  { format: 'Feature', slug: 'features', name: 'Feature films' },
  { format: 'Series', slug: 'series', name: 'Series' },
  { format: 'Music video', slug: 'music-videos', name: 'Music videos' },
] as const;
