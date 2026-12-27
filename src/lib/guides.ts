// Guides: authored lists that answer one viewer question (content/guides). The words are written per guide;
// everything that can go out of date (length, availability, awards, tallies) is read from the entries here,
// so a film that is no longer free to watch leaves the guides that promise it.
import { getCollection, type CollectionEntry } from 'astro:content';
import { catalog, editionName, type Artist, type Film } from './catalog';

type Data = CollectionEntry<'guides'>['data'];
export type GuideRow = { film: Film; artist: Artist; text: string; figure?: string; won?: string };
export type GuideSection = { heading: string; note?: string; rows: GuideRow[] };
export type Guide = {
  id: string;
  entry: CollectionEntry<'guides'>;
  title: string;
  searchTitle?: string;
  description: string;
  kind: Data['kind'];
  updated: string;
  href: string;
  sections: GuideSection[];
  rows: GuideRow[];
  facts: [label: string, value: string][];
  /** The same tallies in a phrase, for links to the guide: "9 films · 57 min". */
  summary: string;
  /** Linked from the Guides page and film pages; a guide with too few films left keeps its address but is not offered. */
  listed: boolean;
};

const MIN_FILMS = 5;
/** 57 → "57 min", 191 → "3h 11m": short enough for the facts row. */
const clock = (mins: number) => {
  const m = Math.round(mins);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`;
};
const listOf = (items: string[]) => new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(items);
const total = (rows: GuideRow[]) => rows.reduce((sum, r) => sum + (r.film.data.runtimeMinutes ?? 0), 0);

let cached: Promise<Guide[]> | undefined;
export const guides = () => (cached ??= build());
/** Works at catalogue level: how many winners can be watched, and at which festivals they won. */
export async function winnersByFestival() {
  const c = await catalog();
  const wins = c.recognitions.filter((r) => r.award.result === 'Winner' && r.film?.data.status === 'Watch now');
  const festivals = c.festivals
    .map((festival) => ({ festival, films: new Set(wins.filter((r) => r.festival.id === festival.id).map((r) => r.film!.id)).size }))
    .filter((f) => f.films > 0);
  return { films: new Set(wins.map((r) => r.film!.id)).size, festivals };
}
export const guidesFeaturing = async (filmId: string) => (await guides()).filter((g) => g.listed && g.rows.some((r) => r.film.id === filmId));

async function build(): Promise<Guide[]> {
  const c = await catalog();
  const winners = await winnersByFestival();
  const entries = (await getCollection('guides')).sort((a, b) => a.data.order - b.data.order);

  /** "Grand Prix, Artefact AI Film Festival" for one win; the festivals' names for several. */
  const winsOf = (film: Film) => {
    const wins = c.recognitionsFor(film.id).filter((r) => r.award.result === 'Winner');
    const names = [...new Set(wins.map((r) => r.festival.data.title))];
    if (names.length > 1) return `Won at ${listOf(names)}`;
    return wins.length ? `${listOf(wins.map((r) => r.award.category))}, ${editionName(wins[0].festival, wins[0].edition)}` : undefined;
  };
  const belongs: Record<Data['kind'], (film: Film) => boolean> = {
    features: (f) => f.data.format === 'Feature' && f.data.status === 'Watch now',
    winners: (f) => f.data.status === 'Watch now' && Boolean(winsOf(f)),
    costs: () => true,
    programme: (f) => f.data.status === 'Watch now',
    upcoming: (f) => f.data.format === 'Feature' && ['In theaters', 'Coming soon', 'Festival screening'].includes(f.data.status),
  };

  return entries.map((entry) => {
    const d = entry.data;
    const written = d.sections.map((s) => ({
      ...s,
      rows: s.films.map(({ film: ref, text, figure }): GuideRow => {
        const film = c.filmById.get(ref.id);
        if (!film) throw new Error(`Guide ${entry.id}: missing film ${ref.id}`);
        // Every number in a cost has to be in the film's own sourced production notes.
        if (figure) {
          const notes = film.data.production.map((p) => p.detail).join(' ');
          for (const n of figure.match(/\d[\d,.]*/g) ?? []) if (!new RegExp(`(?<![\\d.,])${n.replaceAll('.', '\\.')}(?![\\d]|[.,]\\d)`).test(notes)) throw new Error(`Guide ${entry.id}: ${ref.id} costs "${figure}", but its production notes do not mention ${n}`);
        }
        return { film, artist: c.artistOf(film), text, figure, won: d.kind === 'winners' ? winsOf(film) : undefined };
      }),
    }));
    const all = written.flatMap((s) => s.rows);
    const kept = all.filter((r) => belongs[d.kind](r.film));
    const sections = written
      .map((s) => ({ heading: s.heading, note: s.note, rows: s.status ? kept.filter((r) => r.film.data.status === s.status) : s.rows.filter((r) => kept.includes(r)) }))
      .filter((s) => s.rows.length > 0);
    const rows = sections.flatMap((s) => s.rows);

    // For the refresh runs: what a person has to write or remove. The page itself is already correct.
    const dropped = all.filter((r) => !rows.includes(r)).map((r) => r.film.id);
    const unwritten = d.kind === 'features' || d.kind === 'upcoming' ? c.films.filter((f) => belongs[d.kind](f) && !all.some((r) => r.film.id === f.id)).map((f) => f.id) : [];
    if (dropped.length) console.warn(`[guides] ${entry.id}: no longer fits, left off the page: ${dropped.join(', ')}`);
    if (unwritten.length) console.warn(`[guides] ${entry.id}: belongs here but has no text yet: ${unwritten.join(', ')}`);

    const count = (status: string) => String(rows.filter((r) => r.film.data.status === status).length);
    const makers = new Set(rows.map((r) => r.artist.id)).size;
    const longest = Math.max(...rows.map((r) => r.film.data.runtimeMinutes ?? 0));
    const facts: Record<Data['kind'], [string, string][]> = {
      features: [['Films', String(rows.length)], ['Makers', String(makers)], ['Longest', clock(longest)]],
      winners: [['Winners to watch', String(winners.films)], ['Festivals', String(winners.festivals.length)], ['In this guide', String(rows.length)]],
      costs: [['Works', String(rows.length)], ['Feature films', String(rows.filter((r) => r.film.data.format === 'Feature').length)]],
      programme: [['Films', String(rows.length)], ['Running time', clock(total(rows))]],
      upcoming: [['In cinemas', count('In theaters')], ['On the way', count('Coming soon')], ['At festivals', count('Festival screening')]],
    };
    const summary: Record<Data['kind'], string> = {
      features: `${rows.length} films · ${makers} makers`,
      winners: `${winners.films} winners to watch · ${winners.festivals.length} festivals`,
      costs: `${rows.length} works with a reported cost`,
      programme: `${rows.length} films · ${clock(total(rows))}`,
      upcoming: `${count('In theaters')} in cinemas · ${count('Coming soon')} on the way`,
    };
    return {
      id: entry.id, entry, title: d.title, searchTitle: d.searchTitle, description: d.description, kind: d.kind, updated: d.updated,
      href: `/guides/${entry.id}/`, sections, rows, facts: facts[d.kind].filter(([, v]) => v !== '0'), summary: summary[d.kind], listed: rows.length >= MIN_FILMS,
    };
  });
}
