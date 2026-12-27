#!/usr/bin/env node
/**
 * Creates or updates the "Latent Matinee" dashboard in PostHog
 * (docs/analytics.md). Every chart is defined here, so running it again puts
 * the dashboard back the way this file describes.
 *
 *   node scripts/analytics/publish-dashboard.mjs           runs each query, then publishes
 *   node scripts/analytics/publish-dashboard.mjs --check   runs each query only
 *
 * Needs POSTHOG_PERSONAL_API_KEY in .publish.vars (or the environment): a
 * personal API key limited to the PostHog project with Dashboard: Write,
 * Insight: Write, Query: Read and Project: Read. Only Node built-ins;
 * nothing to install.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = 'https://eu.posthog.com';
const PROJECT_NAME = 'Renku Website';
const DASHBOARD_NAME = 'Latent Matinee';
const DASHBOARD_DESCRIPTION =
  'latentmatinee.com: visits, films, artists and the homepage carousel. Managed by scripts/analytics/publish-dashboard.mjs in the ai-films repository; edits made here are overwritten.';
const NOTE_HEAD = '## latentmatinee.com';
const NOTE = `${NOTE_HEAD}\n\nVisits count everyone except visitors who chose No in the analytics banner, and are counted as sessions, because visitors who have not answered are new each day. Unique visitors are counted per day for the same reason. Visit charts leave out an automated browser that reads new pages in bursts; the automated visits chart shows how many. Plays, links, shares and carousel actions count only visitors who chose Yes. Local traffic is left out.`;

/* ── chart builders ── */

// Production only, and only this site's events in the shared project.
const SITE = [
  { key: '$host', value: ['latentmatinee.com'], operator: 'exact', type: 'event' },
  { key: 'surface', value: ['matinee'], operator: 'exact', type: 'event' },
];
const SITE_SQL = `properties.$host = 'latentmatinee.com' AND properties.surface = 'matinee'`;

// An undeclared automated browser has read new pages in tight bursts since
// December 2026 (docs/analytics.md, "Automated visits"). Before a banner answer
// PostHog keeps no browser or network details, so it is recognised by how it
// visits: a one-page visit with no referrer or tag, from a visitor who has not
// answered, that starts within two minutes of at least four others like it.
const BURST_WINDOW_SECONDS = 120;
const BURST_MIN_VISITS = 5;
const ONE_PAGE_DIRECT = `
  SELECT $session_id AS sid, toUnixTimestamp(min(timestamp)) AS t0
  FROM events
  WHERE event = '$pageview' AND ${SITE_SQL} AND timestamp >= now() - INTERVAL 100 DAY
  GROUP BY sid
  HAVING count() = 1
    AND any(properties.$cookieless_mode) = true
    AND coalesce(nullIf(any(properties.$referring_domain), ''), '$direct') = '$direct'
    AND empty(coalesce(any(properties.utm_source), ''))`;
const AUTOMATED_SESSIONS = `
  SELECT d.sid FROM (${ONE_PAGE_DIRECT}) AS d
  WHERE arrayCount(x -> abs(x - d.t0) <= ${BURST_WINDOW_SECONDS}, (SELECT groupArray(t0) FROM (${ONE_PAGE_DIRECT}))) >= ${BURST_MIN_VISITS}`;
const HUMAN_SQL = `$session_id NOT IN (${AUTOMATED_SESSIONS})`;
const HUMAN = { type: 'hogql', key: HUMAN_SQL };

const series = (event, { math = 'total', name = event, properties = [] } = {}) => ({
  kind: 'EventsNode',
  event,
  name: event,
  custom_name: name,
  math,
  properties,
});

const trends = (list, { interval = 'day', dateFrom = '-30d', display = 'ActionsLineGraph', breakdown, filters = [] } = {}) => ({
  kind: 'InsightVizNode',
  source: {
    kind: 'TrendsQuery',
    series: list,
    interval,
    dateRange: { date_from: dateFrom },
    properties: [...SITE, ...filters],
    ...(breakdown ? { breakdownFilter: breakdown } : {}),
    trendsFilter: { display, showLegend: true },
  },
});

const table = (query) => ({ kind: 'DataVisualizationNode', source: { kind: 'HogQLQuery', query }, display: 'ActionsTable' });

// A page opened from a Share button link. Read from the address: for Yes visitors PostHog repeats a link's
// utm_source on later pages and visits, which would count people again.
const FROM_SHARE = `match(toString(properties.$current_url), '[?&]utm_source=share(&|#|$)')`;

// A Share press that went through: the device's menu or a copied link.
const SHARED = { key: 'outcome', value: ['menu', 'copied'], operator: 'exact', type: 'event' };

const visits = (name = 'Visits') => series('$pageview', { math: 'unique_session', name });

// The kind of page, from its address (src/pages/).
const PAGE_TYPE = `multiIf(
  properties.$pathname = '/', 'home',
  properties.$pathname LIKE '/films/%/episodes/%', 'episode',
  properties.$pathname LIKE '/films/genre/%' OR properties.$pathname LIKE '/films/format/%', 'films hub',
  properties.$pathname LIKE '/films/_%', 'film',
  properties.$pathname LIKE '/films%', 'films index',
  properties.$pathname LIKE '/artists/_%', 'artist',
  properties.$pathname LIKE '/artists%', 'artists index',
  properties.$pathname LIKE '/festivals/_%', 'festival',
  properties.$pathname LIKE '/festivals%', 'festivals index',
  properties.$pathname LIKE '/journal/_%', 'journal note',
  properties.$pathname LIKE '/journal%', 'journal index',
  properties.$pathname LIKE '/guides/_%', 'guide',
  properties.$pathname LIKE '/guides%', 'guides index',
  properties.$pathname LIKE '/about%', 'about',
  properties.$pathname LIKE '/privacy%', 'privacy',
  'other')`;

/* ── the charts, in dashboard order (12 columns) ── */

const CHARTS = [
  {
    name: 'Latent Matinee visits by channel',
    description: 'Visits to latentmatinee.com per week, split by where visitors came from.',
    width: 8,
    query: trends([visits()], {
      interval: 'week',
      dateFrom: '-90d',
      display: 'ActionsBar',
      breakdown: { breakdown: '$channel_type', breakdown_type: 'session' },
      filters: [HUMAN],
    }),
  },
  {
    name: 'Latent Matinee visits, last 30 days',
    description: 'Sessions on latentmatinee.com, against the 30 days before.',
    width: 4,
    query: (() => {
      const q = trends([visits()], { display: 'BoldNumber', filters: [HUMAN] });
      q.source.compareFilter = { compare: true };
      return q;
    })(),
  },
  {
    name: 'Latent Matinee unique visitors per day',
    description:
      'Different browsers that visited each day, last 30 days. A visitor who has not answered the banner gets a new code every day, so add up days with care; one who clicks Yes is counted once.',
    width: 8,
    query: trends([series('$pageview', { math: 'dau', name: 'Unique visitors' })], { display: 'ActionsLineGraph', filters: [HUMAN] }),
  },
  {
    name: 'Latent Matinee automated visits left out',
    description:
      'Visits per week that the charts above and below leave out as automated: one-page visits with no referrer or tag, from visitors who have not answered the banner, arriving in bursts of five or more within two minutes. See docs/analytics.md.',
    width: 4,
    query: trends([visits('Automated visits')], {
      interval: 'week',
      dateFrom: '-90d',
      display: 'ActionsBar',
      filters: [{ type: 'hogql', key: `$session_id IN (${AUTOMATED_SESSIONS})` }],
    }),
  },
  {
    name: 'Latent Matinee visits by page type',
    description: 'Visits in the last 30 days that opened each kind of page: home, film, episode, artist, festival, journal, guide and their indexes.',
    width: 6,
    height: 6,
    query: table(`
      SELECT ${PAGE_TYPE} AS page_type, uniq($session_id) AS visits, count() AS page_views
      FROM events
      WHERE event = '$pageview' AND ${SITE_SQL} AND timestamp >= now() - INTERVAL 30 DAY AND ${HUMAN_SQL}
      GROUP BY page_type
      ORDER BY visits DESC`),
  },
  {
    name: 'Where Latent Matinee visitors come from',
    description: 'Visits in the last 30 days by referring website. AI apps such as ChatGPT often send no referrer but tag the link, so a tagged visit shows its utm_source; $direct means neither.',
    width: 6,
    height: 6,
    query: table(`
      SELECT if(coalesce(properties.$referring_domain, '$direct') = '$direct' AND notEmpty(coalesce(properties.utm_source, '')),
          concat('utm: ', properties.utm_source), coalesce(properties.$referring_domain, '$direct')) AS referrer,
        uniq($session_id) AS visits
      FROM events
      WHERE event = '$pageview' AND ${SITE_SQL} AND timestamp >= now() - INTERVAL 30 DAY AND ${HUMAN_SQL}
      GROUP BY referrer
      ORDER BY visits DESC
      LIMIT 25`),
  },
  {
    name: 'Top films',
    description: 'Films opened in the last 30 days: visits to the film page, to its episode pages, and to either.',
    width: 6,
    height: 7,
    query: table(`
      SELECT extract(properties.$pathname, '^/films/([^/]+)') AS film,
        uniq($session_id) AS visits,
        uniqIf($session_id, properties.$pathname NOT LIKE '/films/%/episodes/%') AS film_page,
        uniqIf($session_id, properties.$pathname LIKE '/films/%/episodes/%') AS episodes
      FROM events
      WHERE event = '$pageview' AND ${SITE_SQL} AND properties.$pathname LIKE '/films/_%'
        AND timestamp >= now() - INTERVAL 30 DAY AND ${HUMAN_SQL}
      GROUP BY film
      ORDER BY visits DESC
      LIMIT 50`),
  },
  {
    name: 'Top artists',
    description: 'Artist pages opened in the last 30 days.',
    width: 6,
    height: 7,
    query: table(`
      SELECT extract(properties.$pathname, '^/artists/([^/]+)') AS artist, uniq($session_id) AS visits
      FROM events
      WHERE event = '$pageview' AND ${SITE_SQL} AND properties.$pathname LIKE '/artists/_%'
        AND timestamp >= now() - INTERVAL 30 DAY AND ${HUMAN_SQL}
      GROUP BY artist
      ORDER BY visits DESC
      LIMIT 50`),
  },
  {
    name: 'Films played and links followed per week',
    description:
      'Plays on this site (video_played) and outside links followed (link_opened, by kind: watch, follow, source, link). Visitors who chose Yes only.',
    width: 6,
    query: trends(
      [series('video_played', { name: 'Films played here' }), series('link_opened', { name: 'Links followed' })],
      { interval: 'week', dateFrom: '-90d', display: 'ActionsBar' },
    ),
  },
  {
    name: 'Most watched films (30 days)',
    description:
      'Per film page: plays here and watch links followed to YouTube, Vimeo or the maker. Visitors who chose Yes only.',
    width: 6,
    height: 6,
    query: table(`
      SELECT properties.slug AS film,
        countIf(event = 'video_played') AS played_here,
        countIf(event = 'link_opened' AND properties.what = 'watch') AS watched_elsewhere,
        played_here + watched_elsewhere AS total
      FROM events
      WHERE event IN ('video_played', 'link_opened') AND ${SITE_SQL} AND properties.page_type = 'film'
        AND timestamp >= now() - INTERVAL 30 DAY
      GROUP BY film
      HAVING total > 0
      ORDER BY total DESC
      LIMIT 50`),
  },
  {
    name: 'Latent Matinee shares per week',
    description:
      'Share button on film, artist and guide pages (page_shared, since December 27, 2026): shares through the device menu or by copying the link, and how many different people shared. Cancelled menus are left out. Whether a copied link was posted is not known; the visits it brings are in the shared links charts. Visitors who chose Yes only.',
    width: 6,
    query: trends(
      [
        series('page_shared', { name: 'Shares', properties: [SHARED] }),
        series('page_shared', { math: 'dau', name: 'People who shared', properties: [SHARED] }),
      ],
      { interval: 'week', dateFrom: '-90d', display: 'ActionsBar' },
    ),
  },
  {
    name: 'Most shared pages (30 days)',
    description:
      'Per film, artist or guide: people who shared it, shares through the device menu, links copied, and menus opened but cancelled. Visitors who chose Yes only.',
    width: 6,
    query: table(`
      SELECT properties.page_type AS page_type, properties.slug AS page,
        uniqIf(distinct_id, properties.outcome IN ('menu', 'copied')) AS people,
        countIf(properties.outcome = 'menu') AS share_menu,
        countIf(properties.outcome = 'copied') AS links_copied,
        countIf(properties.outcome = 'cancelled') AS cancelled
      FROM events
      WHERE event = 'page_shared' AND ${SITE_SQL} AND timestamp >= now() - INTERVAL 30 DAY
      GROUP BY page_type, page
      ORDER BY share_menu + links_copied DESC
      LIMIT 50`),
  },
  {
    name: 'Latent Matinee visits from shared links per week',
    description:
      'Visits that opened a link given out by a Share button (utm_source=share in the address, since December 27, 2026). Counts everyone except visitors who chose No, whoever shared the link.',
    width: 6,
    query: trends([visits('Visits from shared links')], {
      interval: 'week',
      dateFrom: '-90d',
      display: 'ActionsBar',
      filters: [{ type: 'hogql', key: FROM_SHARE }],
    }),
  },
  {
    name: 'Pages opened from shared links (30 days)',
    description: 'Pages opened through a Share button link, and the website the link was on where the browser says so; $direct means it did not, as with most messaging apps.',
    width: 6,
    query: table(`
      SELECT properties.$pathname AS page, coalesce(nullIf(properties.$referring_domain, ''), '$direct') AS opened_from,
        uniq($session_id) AS visits
      FROM events
      WHERE event = '$pageview' AND ${SITE_SQL} AND ${FROM_SHARE} AND timestamp >= now() - INTERVAL 30 DAY
      GROUP BY page, opened_from
      ORDER BY visits DESC
      LIMIT 50`),
  },
  {
    name: 'Latent Matinee Yes answers per week',
    description:
      'Visitors who chose Yes in the analytics banner each week ($opt_in). Since December 4, 2026 the page where a visitor says Yes is counted as an anonymous visit, so Yes visits understate how many say Yes; this counts the answers. No answers send nothing and cannot be counted.',
    width: 4,
    query: trends([series('$opt_in', { math: 'dau', name: 'Yes answers' })], {
      interval: 'week',
      dateFrom: '-90d',
      display: 'ActionsBar',
    }),
  },
  {
    name: 'Featured carousel actions per week',
    description:
      'Homepage carousel impressions, tab choices, details clicks and watch clicks, each counted once per work per page visit. Visitors who chose Yes only.',
    width: 8,
    query: trends([series('matinee_feature_interaction', { name: 'Carousel actions' })], {
      interval: 'week',
      dateFrom: '-90d',
      display: 'ActionsBar',
      breakdown: { breakdown: 'action', breakdown_type: 'event' },
    }),
  },
  {
    name: 'Featured works engagement (28 days)',
    description:
      'Per featured work and slate start date: impressions and the share that led to a watch or details click. Under 50 impressions is directional only. Visitors who chose Yes only. scripts/featured-engagement.mjs runs the same count for the homepage review.',
    width: 12,
    height: 6,
    query: table(`
      SELECT
        properties.film_slug AS work,
        properties.feature_since AS featured_since,
        any(properties.format) AS format,
        any(properties.watch_mode) AS watch_mode,
        min(toInt(properties.slot)) AS best_slot,
        countIf(properties.action = 'impression') AS impressions,
        countIf(properties.action = 'select') AS tab_choices,
        countIf(properties.action = 'details') AS details_clicks,
        countIf(properties.action = 'watch') AS watch_clicks,
        round(100 * watch_clicks / nullIf(impressions, 0), 1) AS watch_pct,
        round(100 * details_clicks / nullIf(impressions, 0), 1) AS details_pct
      FROM events
      WHERE event = 'matinee_feature_interaction' AND ${SITE_SQL}
        AND timestamp >= now() - INTERVAL 28 DAY
      GROUP BY work, featured_since
      ORDER BY featured_since DESC, impressions DESC`),
  },
];

/* ── publishing ── */

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function apiKey() {
  const path = join(root, '.publish.vars');
  const line =
    existsSync(path) && readFileSync(path, 'utf8').split('\n').find((l) => /^\s*POSTHOG_PERSONAL_API_KEY\s*=/.test(l));
  const fromFile = line ? line.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '') : '';
  const key = fromFile || process.env.POSTHOG_PERSONAL_API_KEY;
  if (!key) throw new Error('POSTHOG_PERSONAL_API_KEY is not set in .publish.vars (see docs/analytics.md).');
  return key;
}

function client(key) {
  return async function request(method, path, body) {
    const res = await fetch(new URL(path, APP), {
      method,
      redirect: 'error',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(30000),
    });
    const text = await res.text();
    if (!res.ok) {
      const hint =
        res.status === 401 || res.status === 403
          ? ' Give the key Dashboard: Write, Insight: Write, Query: Read and Project: Read.'
          : '';
      throw new Error(`PostHog ${method} ${path} answered HTTP ${res.status}: ${text.replaceAll(key, '[key]').slice(0, 300)}${hint}`);
    }
    return text ? JSON.parse(text) : null;
  };
}

/** Lays the charts out left to right in rows of 12 columns, under the note. */
function layouts() {
  let x = 0;
  let y = 2;
  let row = 0;
  return CHARTS.map((chart) => {
    const h = chart.height ?? 5;
    if (x + chart.width > 12) {
      y += row;
      x = 0;
      row = 0;
    }
    const layout = { x, y, w: chart.width, h };
    x += chart.width;
    row = Math.max(row, h);
    return layout;
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((a) => a !== '--check')) throw new Error('Usage: node scripts/analytics/publish-dashboard.mjs [--check]');
  const api = client(apiKey());
  const project = await api('GET', '/api/projects/@current/');
  if (project.name !== PROJECT_NAME) throw new Error(`The key's project is "${project.name}", not "${PROJECT_NAME}".`);
  const base = `/api/projects/${project.id}`;

  // Every query first, so a broken chart stops the run before the dashboard changes.
  const failures = [];
  for (const chart of CHARTS) {
    try {
      const result = await api('POST', `${base}/query/`, { query: chart.query.source });
      console.log(`Checked "${chart.name}": ${result.results?.length ?? 0} rows.`);
    } catch (e) {
      failures.push(`"${chart.name}": ${e.message}`);
    }
  }
  if (failures.length) throw new Error(`${failures.length} chart queries failed:\n${failures.join('\n')}`);
  if (args.includes('--check')) return;

  const all = await api('GET', `${base}/dashboards/?limit=200`);
  const found = all.results.find((d) => d.name === DASHBOARD_NAME && !d.deleted);
  const dashboard = found
    ? await api('PATCH', `${base}/dashboards/${found.id}/`, { description: DASHBOARD_DESCRIPTION })
    : await api('POST', `${base}/dashboards/`, { name: DASHBOARD_NAME, description: DASHBOARD_DESCRIPTION });
  const path = `${base}/dashboards/${dashboard.id}/`;
  const tiles = () => api('GET', path).then((d) => d.tiles.filter((t) => !t.deleted));

  let current = await tiles();
  for (const chart of CHARTS) {
    const insight = { name: chart.name, description: chart.description, query: chart.query };
    const tile = current.find((t) => t.insight?.name === chart.name);
    if (tile) await api('PATCH', `${base}/insights/${tile.insight.id}/`, insight);
    else await api('POST', `${base}/insights/`, { ...insight, dashboards: [dashboard.id] });
  }
  const note = current.find((t) => t.text?.body?.startsWith(NOTE_HEAD));
  await api('PATCH', path, {
    tiles: [note ? { id: note.id, text: { id: note.text.id, body: NOTE } } : { text: { body: NOTE } }],
  });

  current = await tiles();
  const planned = layouts();
  const positions = current.map((t, i) => {
    const at = CHARTS.findIndex((c) => c.name === t.insight?.name);
    const layout = t.text?.body?.startsWith(NOTE_HEAD)
      ? { x: 0, y: 0, w: 12, h: 2 }
      : at >= 0
        ? planned[at]
        : { x: 0, y: 100 + i * 5, w: 6, h: 5 };
    return { id: t.id, layouts: { sm: layout, xs: { x: 0, y: layout.y, w: 1, h: layout.h } } };
  });
  await api('PATCH', path, { tiles: positions });
  console.log(`Published "${DASHBOARD_NAME}" with ${CHARTS.length} charts: ${APP}/project/${project.id}/dashboard/${dashboard.id}`);
}

main().catch((e) => {
  console.error(`[analytics-dashboard] ${e.message}`);
  process.exitCode = 1;
});
