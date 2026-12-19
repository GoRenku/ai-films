// Browsing hubs: one crawlable page per broad genre group and per format, each with a short introduction
// in the house voice. Genre groups come from catalog.ts (GENRE_GROUPS) and include every format; music videos are also a format.
import { catalog, genresOf, workTally, type Film } from './catalog';
import { FORMAT_HUBS, genreHubs } from './seo';

export type Hub = { kind: 'genre' | 'format'; slug: string; label: string; heading: string; intro: string; films: Film[]; href: string };

const GENRE_COPY: Record<string, [heading: string, intro: string]> = {
  'Sci-fi': ['Science fiction', 'Other worlds, near futures and machines that think.'],
  Fantasy: ['Fantasy films', 'Myths, fairy tales, folklore and the supernatural, retold and invented.'],
  Horror: ['Horror films', 'Dread, monsters and liminal spaces, from short scares to series.'],
  Animation: ['Animated films', 'Animated shorts, features and series in every style.'],
  Comedy: ['Comedies', 'Satire, sitcoms and stranger jokes.'],
  Thriller: ['Thrillers', 'Mysteries, crime, heists and suspense.'],
  Drama: ['Dramas', 'Family stories, romances, memories and coming-of-age tales.'],
  History: ['Historical films', 'Stories set in the past: history, legend and period pieces.'],
  Adventure: ['Adventure films', 'Action, survival and superhero stories.'],
  Documentaries: ['Documentaries', 'Documentaries, docudramas and experiments about the real world.'],
};
const FORMAT_COPY: Record<string, [heading: string, intro: string]> = {
  shorts: ['Short films', 'Short films, each with who made it and where to watch it.'],
  features: ['Feature films', 'Feature-length films, and where to see them.'],
  series: ['Series', 'Series followed episode by episode.'],
  'music-videos': ['Music videos', 'Music videos, credited to both the filmmaker and the musician.'],
};

export async function hubs(): Promise<Hub[]> {
  const { films } = await catalog();
  const genre = genreHubs.map(({ name, slug }) => ({
    kind: 'genre' as const,
    slug,
    label: name,
    heading: GENRE_COPY[name][0],
    intro: GENRE_COPY[name][1],
    films: films.filter((f) => genresOf(f.data.genre).includes(name)),
    href: `/films/genre/${slug}/`,
  }));
  const format = FORMAT_HUBS.map(({ format, slug, name }) => ({
    kind: 'format' as const,
    slug,
    label: name,
    heading: FORMAT_COPY[slug][0],
    intro: FORMAT_COPY[slug][1],
    films: films.filter((f) => f.data.format === format),
    href: `/films/format/${slug}/`,
  }));
  return [...format, ...genre].filter((h) => h.films.length > 0);
}

/** "48 films by 31 artists, 40 free to watch now, from 2023 to 2026." */
export function hubFacts(hub: Hub) {
  const artists = new Set(hub.films.map((f) => f.data.artist.id)).size;
  const free = hub.films.filter((f) => f.data.status === 'Watch now').length;
  const years = hub.films.map((f) => f.data.year).sort();
  const span = years[0] === years.at(-1) ? `from ${years[0]}` : `from ${years[0]} to ${years.at(-1)}`;
  return `${workTally(hub.films)} by ${artists} ${artists === 1 ? 'artist' : 'artists'}, ${free} free to watch now, ${span}.`;
}
