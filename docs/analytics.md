# Analytics

Date: 2026-12-18 (plays and links added the same day)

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
  and unique visitors per day.
- Visits by page type (from the page address), referring websites, top films
  (film page and episode pages) and top artists.
- Films played and links followed per week, and the most watched films (30 days).
- Homepage carousel actions per week and featured works engagement (28 days).
  These count only visitors who chose Yes.

Page views carry no page-type property, so page type, film and artist come
from `$pathname`. A new route in `src/pages/` needs a line in `PAGE_TYPE` in the
script, or it shows as `other`.
