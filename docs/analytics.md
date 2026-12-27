# Analytics

Date: 2026-12-27 (shares counted)

Status: current

How latentmatinee.com's PostHog dashboard is published. The consent model,
the events and the UTM convention are documented in the studio repository's
[Web analytics and attribution](https://github.com/GoRenku/studio/blob/main/docs/operations/web-analytics-and-attribution.md);
the dashboard follows the same setup as previously.fyi and readtheupside.com.

## Where things are

| What | Where |
| --- | --- |
| The only code that talks to PostHog | `src/components/WebsiteAnalytics.astro` |
| Homepage carousel events | `src/lib/feature-analytics.ts` |
| Plays and outside links (Yes only): `video_played` {page_type, slug, title, provider}, `link_opened` {page_type, slug, domain, what: watch, follow, source or link} | `src/components/WebsiteAnalytics.astro` |
| Share button (Yes only): `page_shared` {page_type, slug, outcome: menu, copied or cancelled} | `src/components/ShareButton.astro`, sent by `WebsiteAnalytics.astro` |
| Banner | `src/components/CookieConsent.astro` |
| Privacy notice (`/privacy/`) | `src/pages/privacy.astro` |
| Dashboard definition | `scripts/analytics/publish-dashboard.mjs` |
| Carousel counts for the homepage review | `scripts/featured-engagement.mjs` (see docs/content-refresh.md) |

PostHog project: the EU project **Renku Website**, shared with gorenku.com,
previously.fyi and readtheupside.com because the free plan allows one project.
This site's events carry `surface: 'matinee'`, and the dashboard also filters
on `$host = latentmatinee.com`, so local traffic and the other sites stay out.
gorenku.com visits that came from Latent Matinee stay on the **Renku growth**
dashboard, which the studio repository publishes.

## Dashboard

```bash
node scripts/analytics/publish-dashboard.mjs --check
```

Runs every chart query and changes nothing.

```bash
node scripts/analytics/publish-dashboard.mjs
```

Runs the queries, then creates or updates the **Latent Matinee** dashboard and
prints its URL. Charts are matched by name; edits made in PostHog are
overwritten on the next run.

It reads `POSTHOG_PERSONAL_API_KEY` from `.publish.vars` (gitignored; copy
`.publish.vars.example`) or the environment: a personal API key
(**Settings → User → Personal API keys**) limited to the Renku Website
project, with Dashboard: Write, Insight: Write, Query: Read and Project: Read.
Any key with those scopes on that project works, such as the one used for the
Previously and The Upside dashboards.

Charts:

- Visits by channel (weekly), visits in the last 30 days against the 30 before,
  unique visitors per day, and the automated visits left out of those charts.
- Visits by page type (from the page address), referring websites, top films
  (film page and episode pages) and top artists.
- Films played and links followed per week, and the most watched films (30 days).
- Shares and people who shared per week, and the most shared pages (30 days).
- Visits from shared links per week, and the pages they opened (30 days). Links
  from the Share button end in `?utm_source=share`, so these count everyone
  except No visitors. They read the tag from the page address: for Yes visitors
  PostHog repeats a link's `utm_source` on later pages and visits.
- Yes answers per week (`$opt_in`), homepage carousel actions per week and
  featured works engagement (28 days). These count only visitors who chose Yes.

Since December 4, 2026 the page where a visitor says Yes is counted once, as
an anonymous visit, and is not sent again under the visitor's identifier. A
visitor who says Yes on the only page they read therefore never shows up as a
Yes visit, so Yes visits understate how many people say Yes; the Yes answers
chart counts the answers themselves. Before December 4, No visitors were still
counted (cookieless, with browser details), so visits with browser details
from before that date mix Yes and No visitors. No answers have sent nothing
since then and cannot be counted.

Page views carry no page-type property, so page type, film and artist come
from `$pathname`. A new route in `src/pages/` needs a line in `PAGE_TYPE` in the
script, or it shows as `other`.

## Automated visits

Since December 5, 2026 an automated browser has read latentmatinee.com in
bursts: 15 to 35 one-page visits within two or three minutes, mostly around
06:00 and 23:00 UTC, each reading a newly linked journal note, festival or
film page, plus the journal, festival, films and home indexes. It runs the
page's JavaScript and never answers the banner, so PostHog counts each page
as a visit but keeps only the page and time. Cloudflare's security analytics
(Security → Analytics, sampled logs) show the bursts coming mostly from
AS139341 (ACE, registered in Singapore; PeeringDB lists it as Tencent's EdgeOne
CDN) with the browser string Chrome 151 on Windows, from addresses in many
countries. It does not declare itself as a bot, so PostHog's bot filters
(`$virt_is_bot`, custom bot rules) cannot see it: they read the user agent and
IP, which are not stored before a Yes.

The dashboard recognises it by how it visits. `AUTOMATED_SESSIONS` in the
script selects visits that:

- read one page,
- have `$cookieless_mode` (the visitor has not answered),
- have no referrer and no `utm_source`, and
- start within 120 seconds of at least four other visits like them.

Visit charts (channels, 30-day total, unique visitors, page types, referrers,
top films and top artists) leave those visits out; **Latent Matinee automated
visits left out** shows how many per week. Plays, links followed, shares and
carousel actions need a Yes and were never affected.

Limits: the rule is a pattern, not an identification. It misses the
browser's slower visits outside bursts and any long visit (one read 121 pages
on December 14), and a real burst of people arriving with no referrer at the
same moment would be left out too. PostHog's own Web analytics screens still
count everything. If the pattern changes, compare the weekly automated chart
with the Direct channel and check Cloudflare's sampled logs for the burst
times before changing `BURST_WINDOW_SECONDS` or `BURST_MIN_VISITS`.
