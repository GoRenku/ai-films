# Latent Matinee

A small, static Astro site for discovering AI films and filmmakers. Content lives in Markdown; Git records all edits. No database, CMS, or runtime API is required.

## Develop

Requires Node 22.23.4 or newer in the 22.x line, or 24.22.1 or newer in the 24.x line, and the pinned pnpm 11.7.0 (declared in package.json).

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm check
pnpm build
pnpm check:pages
```

`pnpm check:pages` opens the built homepage and changed pages in headless Chrome at desktop and mobile widths, reports problems and saves screenshots; it needs an installed Chrome and no running server. `--base https://latentmatinee.com` runs the same checks on the live site.

The local preview uses port 4327. Production is static output in dist/, published to https://latentmatinee.com on Cloudflare Pages (project `latent-matinee`, configured in wrangler.jsonc). Dist and node_modules are not committed.

## Deploy

```sh
pnpm deploy:cloudflare
```

This runs `pnpm check` and `pnpm build` (including the generated-page link and asset check), then uploads dist/ with the pinned wrangler. It reads `CLOUDFLARE_TOKEN` (a token with Cloudflare Pages: Edit) and `CLOUDFLARE_ACCOUNT_ID` from the git-ignored `.env`. Deploy only committed work that has already been pushed to GitHub. public/_headers sets security headers and caching, and keeps the pages.dev hosts out of search. After a successful upload the script compares the live sitemap with the new one and sends the added, changed and removed URLs to IndexNow (Bing and the other participating engines; key file `public/<key>.txt`); an IndexNow failure is logged, not fatal.

Cloudflare setup (already in place; do not recreate): `latent-matinee` is a classic Pages project with custom domains latentmatinee.com and www.latentmatinee.com (proxied CNAMEs to latent-matinee.pages.dev). A zone Single Redirect rule sends www to the apex with a 301, excluding `/.well-known/` so certificate validation keeps working. Recent wrangler versions try to move new Pages projects to Workers; deploying to this existing project is unaffected.

## Content

- content/artists/<slug>.md: artist biography, verified X profile and provenance, links, editorial context.
- content/films/<slug>.md: film details, artist reference, availability, watch links, source and image credits, and sourced production disclosures.
- content/festivals/<slug>.md: an AI film festival or competition with its editions, dated milestones (calls, deadlines, shortlists, votes, screenings, results) and organiser-published awards. Phases such as Entries open or Results are computed from the dates; awards feed artist and film pages.
- content/updates/YYYY-MM-DD-<slug>.md: a dated note referencing films, artists and festivals.
- content/guides/<slug>.md: a guide that answers one viewer question with a set of films, each with a line written for it. Lengths, availability, awards and tallies are read from the film and festival entries.
- src/content.config.ts: frontmatter schema. Required fields and reference checks run during build.
- public/media/: credited promotional stills and thumbnails used to identify films.

Copy a relevant existing file to add an entry. Slugs are stable filenames. Record discoveredAt and lastVerifiedAt using YYYY-MM-DD strings. Format is Short film, Feature, Series or Music video; music videos use the genre Music video, credit the song artist in `musician` and get their own home-page rail and films filter. Runtime is approximate. A series has no runtime of its own: it lists its `episodes` in release order (see docs/content-refresh.md), and each episode carries its own runtime, status and watch link. Avoid unnecessary edits to verification dates.

## Periodic refresh

Two local Claude scheduled tasks maintain the site: a daily refresh at 11:00 Europe/Madrid (X API intake, YouTube channel sweep, discovery, records, journal, featured review, publication) and a deep watch on Mondays and Thursdays at 12:30 (festivals, a wide discovery survey, YouTube playback upgrades, upkeep). The [scheduled refresh runbook](docs/refresh-runbook.md) is the operating procedure, including the research safety rules; see also the [maintenance plan](docs/maintenance-plan.md) and the [content refresh procedure](docs/content-refresh.md).

Bookmark intake uses a daily first-page read and a separate initial sample capped at 100 returned entries. The OAuth helper renews user tokens privately; setup and live acceptance steps are documented in the [X discovery runbook](docs/x-discovery.md). Original post dates do not identify when bookmarks were saved.

Scheduled editorial refreshes are content-only: Markdown entries, credited media, refresh summaries and editorial research notes. They must not change CSS, templates, layouts, application code, deployment configuration or dependencies. Layout issues require a separate explicitly requested task. Publication uses the existing `pnpm deploy:cloudflare` command; the former Sites target is retired.

## Package safety

pnpm-workspace.yaml enforces a seven-day release age, strict release metadata checks, no missing timestamps, and restrictions on exotic transitive dependencies. All direct dependencies and the package manager are pinned. The lockfile is committed. Dependency scripts are denied unless explicitly allowed; esbuild is the sole allowed build script.

Routine content refreshes must not upgrade packages. Dependency updates are separate maintenance changes: inspect the lockfile diff, retain the release-age gate, run pnpm audit, check and build, and commit only after verification. The waiting period reduces exposure to newly published attacks; it is not a guarantee of safety.

## Design and credits

Palette and typography adapted from the existing studio website. Fraunces is provided by @fontsource-variable/fraunces. IBM Plex Sans is self-hosted from the existing website; its license is retained with the font files. Every film page links to its image source and factual sources.

Every page is derived from the content collections; no section is hand-curated. src/lib/catalog.ts holds the shared rules:

- The homepage hero shows an editorial selection from `content/featured.json`. The daily editorial review weighs recency, audience response, relevance and how the credited artwork reads full-screen. The slate allows one work per creator, up to two music videos and a seven-day feature window per pick. Posters (`imageFit: contain`) fill the frame in the hero and retain their full composition on cards and film pages.
- “New” badges cover the last three days of additions; the weekly tally covers seven, both measured from the newest content date rather than the build date.
- Free-text `genre` stays editorial. Ten broad genre groups are derived from it by keyword for browsing and filters; extend the patterns rather than adding a frontmatter field.
- YouTube and Vimeo watch links for Watch now films play in an embedded player (youtube-nocookie / Vimeo `dnt`) that loads only when pressed. Other links open at the source.
- Films and Artists filtering, sorting and search run client-side over the static HTML; filter state lives in the URL query.
- The hero is a full-bleed, fixed-height carousel with text anchored bottom-left. Fix layout problems inside that structure (for example the poster size caps in global.css) rather than converting slides to boxed or column layouts.
- “Films” means shorts, features and series; music videos are counted separately (`workTally`). Every count on the site uses that rule; the mixed Films list says “titles”.
- Film and artist pages use their existing credited artwork, unchanged, as the share picture (`og:image`); an artist uses the same cover their page shows. Nothing is cropped, resized or generated.
- `/journal/rss.xml` and `/sitemap.xml` are generated from the content at build time, and `public/robots.txt` names the sitemap. `scripts/validate-build.mjs` fails the build if the sitemap misses a page, robots.txt loses its Sitemap line, a feed item has no page, or a share picture is missing.
- Outbound links to gorenku.com, with their link tags, live in `src/lib/external-links.ts`. The footer line and the About section are the only places that mention Renku.

## Analytics and privacy

The site asks visitors before storing an analytics identifier. Until they answer, PostHog (EU) counts page views only, cookieless, with browser, device and location details removed and nothing stored in the browser. Yes visitors send page views, page-leave times, feature events, films played on the site (`video_played`), outside links followed (`link_opened`) and pages shared (`page_shared`) with a browser identifier; No sends nothing at all. The footer's Analytics choice reopens the banner, and /privacy/ is the visitor-facing notice. The event list, consent states, UTM convention and PostHog configuration are documented in [Web analytics and attribution](https://github.com/GoRenku/studio/blob/main/docs/operations/web-analytics-and-attribution.md). The **Latent Matinee** PostHog dashboard is defined in `scripts/analytics/publish-dashboard.mjs`; see [docs/analytics.md](docs/analytics.md) for how to publish it.

## Source and publication workflow

This checkout at `/Users/keremk/Projects/aitinkerbox/ai-films` is the source of truth. Every accepted content refresh must be written here, validated, committed and pushed to GitHub (`origin`, GoRenku/ai-films) before that same commit is deployed to Cloudflare Pages with `pnpm deploy:cloudflare`. A private research queue is only an intake mechanism, never a substitute for repository content. If hosting fails, retain the validated changes in this repository and GitHub and report publication as pending.

### September 18, 2026 content refresh

- [Charlie Driscoll](content/artists/charlie-driscoll.md) and [Tales of Grimwicke — Chapter I](content/films/tales-of-grimwicke.md): release artwork, watch link and disclosed production process.
- [Grimble & Wobbles](content/films/grimble-and-wobbles.md): Joss Monzoni’s short comedy, original imagery and sourced workflow.
- [Journal note](content/updates/2026-09-18-animal-worlds.md): links the two additions.

### September 19, 2026 content refresh

- [Backrooms Nemoris](content/films/backrooms-nemoris.md) and [Javi Lopez](content/artists/javi-lopez.md): official pilot, artwork, verified X profile and sourced sound/editing/model disclosures.
- [Odysseus: The Fall](content/films/odysseus-the-fall.md): new creator-reported cost and likeness count, with earlier credits and funding context preserved.
- [Journal note](content/updates/2026-09-19-sound-and-production.md): highlights the additions.

### September 20, 2026 content refresh

- [A Face Only a Mother Could Love](content/films/a-face-only-a-mother-could-love.md): added its verified BIAIFF official selection and September 17 cinema programme credit, distinguishing the screening from an award.
- Updated the research watchlist with public festival leads and the unresolved authorship of The Poison Taster.

- [Gabriel Olson](content/artists/gabriel-olson.md): new director profile and [journal note](content/updates/2026-09-20-gabriel-olson.md), with DuckTales concept-trailer links, Jason Pachomski’s editing credit and verified X monitoring. No completed-film entry or feature announcement inferred.

### What’s New and three additional releases

- Added The Poison Taster / Absurd, Life Lines / Christopher Fryant and NiE / Nishiyama Seigo with official imagery and full viewing links.
- Homepage What’s New and /whats-new/ automatically showed dated new films, artists and editorial updates (both removed on 2026-11-24 in favour of the Journal).
- Missing secondary production details no longer block otherwise verified, curated releases.

### September 21, 2026 content refresh

- [Er Loop](content/films/er-loop.md) and [Marco Magario](content/artists/marco-magario.md): full release, official artwork, verified X and creator-linked reference/voice/music workflow.
- [Sinuca de Bico (Cornered)](content/films/sinuca-de-bico-cornered.md) and [Odair Faléco & Davi Moori](content/artists/odair-faleco-and-davi-moori.md): full film, credited artwork, named creative roles and official BIAIFF/Cinema Shift results.
- Both additions appear automatically in What’s New. Missing models and budget details remain research questions, not publication blockers.

### September 22, 2026 content refresh

- [Backrooms Nemoris](content/films/backrooms-nemoris.md): creator-sourced narrative planning and intended clue/payoff structure, distinguished from completed episodes.
- [Verena Puhm](content/artists/verena-puhm.md): original portfolio, studio background and credited Nobody Dies on Mars trailer; official XPRIZE finalist status, not an award or full-film release.
- [Journal note](content/updates/2026-09-22-story-plans-and-a-finalist.md) makes the substantive update visible in What’s New.

### September 23, 2026 content refresh

- [An Artist](content/films/an-artist.md): full animated short, inspected official artwork, verified playback, BIAIFF third-place award and scoped Runway/Dreamina disclosures.
- [Abel Art](content/artists/abel-art.md): portfolio context and verified X profile added to daily monitoring. Both additions appear automatically in What’s New.

### September 24, 2026 content refresh

- Added [GOOD BOY](content/films/good-boy.md) and [Dair Karakeev](content/artists/dair-karakeev.md), with official artwork, multi-tool credits and earlier filmmaking context.
- Added [The First Anunnaki](content/films/the-first-anunnaki.md) and [Lucas M. Kern](content/artists/lucas-m-kern.md), with episode-specific runtime and creative credits.
- Added [Beyond the World: Book of Life](content/films/beyond-the-world-book-of-life.md) and [OVIS AI](content/artists/ovis-ai.md), distinguishing creator-reported costs and schedule from verified release facts.
- All three have original full-release links and appear in What’s New. Playback verification remains incomplete; status is Released rather than Watch now.

### September 25, 2026 content refresh

- Added [The Sorrowful Figure](content/films/the-sorrowful-figure.md) with verified full playback, official artwork and named production credits. Added [Contanimation’s directors](content/artists/contanimation.md) and verified studio X account.
- Added [Philipp Lenssen](content/artists/philipp-lenssen.md), his body of work, verified X profile and current Autonomous release links. The project’s part-by-part/in-progress status is explicit.

### September 26, 2026 content refresh

- [Passport Rush](content/films/passport-rush.md) and [Higgsfield Studio](content/artists/higgsfield-studio.md): original full-release link, inspected official artwork, verified playback, and sourced animation, design, finishing and practical production disclosures. Named individuals, budget and exact video models remain explicit unknowns.
- Documentation now matches the authorized 13:00 Europe/Madrid refresh schedule.

### September 27, 2026 content refresh

- [Passport Rush](content/films/passport-rush.md): verified studio disclosure adds Seedance 2.5, Claude Opus 5.5 and Photoshop with their distinct roles, replacing previously unresolved model details.
- [Dated journal note](content/updates/2026-09-27-passport-rush-models.md) surfaces the substantive update in What’s New.

### September 28, 2026 content refresh

- Updated [Verena Puhm](content/artists/verena-puhm.md) with verified Future Vision XPRIZE second place.
- [Results journal note](content/updates/2026-09-28-future-vision-results.md) distinguishes awards and future production support from completed-feature releases.

### September 29, 2026 content refresh

- [Life Lines](content/films/life-lines.md): added Cate Bligh’s credited editing/finishing contribution and sourced model, sound, planning and continuity disclosures from the maker’s September 28 article.
- [Gods Don’t Give Gifts](content/films/gods-dont-give-gifts.md): linked the first official teaser without changing forthcoming status.
- [Journal note](content/updates/2026-09-29-life-lines-making-of-and-gossip-goblin-teaser.md): surfaces both updates in What’s New.

### September 30, 2026 content refresh

- [Morgue Cat production note](content/updates/2026-09-30-morgue-cat-production.md): sourced continuity and collaboration disclosures; forthcoming status preserved.
- [Absurd](content/artists/absurd.md): linked the new production account.

### October 1, 2026 content refresh

- [Gods Don’t Give Gifts](content/films/gods-dont-give-gifts.md) and Zack London: replaced current October 30 claims with the studio’s September 30 winter window; retained the older announcement with a correction.
- [Timing note](content/updates/2026-10-01-gossip-goblin-winter-window.md) surfaces the change in What’s New.

### October 1 — weekly director-watch findings incorporated

- Added Zahid Iqbal and The Mother’s Monster, with original full-film link, artwork and scoped studio cost/schedule disclosures.
- Added Vikki Bardot and A Woman Asleep, with credited artwork, reported production roles and attributed exhibition plans.
- Added Yue Ming and Sanxingdui: Future Past, with release artwork, reported creative credits and October 23 announcement.
- New journal note surfaces all three in What’s New. Contanimation’s weekly mention reconciles to existing entries.

### October 2, 2026 content refresh

- SPARE / 汗青 HQ: original full release, verified playback, credited artwork and Kling 4.0/Omni Reference disclosure with beta-access context.
- Morgue Cat — Episode 1 / Absurd: released first episode, official image and scoped collaboration/continuity facts; earlier forthcoming note reconciled.
- Dated journal note adds Alex Patrascu’s documentary performance and continuity disclosures as craft coverage, with attribution and factual-review limits.

### October 3, 2026 content refresh

- [Crownless & Bound](content/films/crownless-and-bound.md) and [Taylor Matter](content/artists/taylor-matter.md): official artwork, festival evidence, named poster credits and disclosed set-construction workflow.
- [Cracked Chimes](content/films/cracked-chimes.md) and [Anthony Jegu](content/artists/anthony-jegu.md): original production credits, official project X, artwork and trailer, with festival-summary discrepancies resolved in favor of production sources.
- [Maki Death Games — Nexus Episode 5](content/films/maki-death-games.md): playable original release, image, model disclosures and public 3D planning techniques.
- [What's New note](content/updates/2026-10-03-built-spaces-and-collaboration.md): three additions and attributed Paul Schrader announcement coverage, without treating planned work as released.

### October 4, 2026 content refresh

- [BOSS](content/films/boss.md) and [Jenny Krakovsky](content/artists/jenny-krakovsky.md): creator-made poster, verified X, original biography and production diary; completion is distinguished from forthcoming audience access, and no first-ever claims are adopted.
- [HAYDON](content/films/haydon.md): official BAIFF October 13 afternoon screening listing in Venice, with the programme-update notice retained.
- [Journal note](content/updates/2026-10-04-features-and-festival-screening.md): highlights the feature and exhibition updates. Packages and lockfile unchanged.

### October 5, 2026 — memory, performance and final credits

- [Candela](content/films/candela.md) and [Magnific Studios](content/artists/magnific-studios.md): full-film access, inspected official artwork, verified X profile and original shot/music breakdowns.
- [BOSS](content/films/boss.md): final poster, named associate producers and original-score credit; access status remains qualified.
- [Journal note](content/updates/2026-10-05-memory-and-film-credits.md) highlights these changes in What’s New. Packages and lockfile unchanged.

### October 6, 2026 — serial mysteries and a release date

- [Daniił Vołkaŭ](content/artists/daniil-volkau.md), [HOLED](content/films/holed.md) and [The Wrong Planet](content/films/the-wrong-planet.md): verified creator identity, original artwork, public episode access and qualified feature-release evidence; production claims remain work-specific.
- [Henry Daubrez](content/artists/henry-daubrez.md): JUNKYARD KING Chapter 3’s October 7 noon ET announcement and scoped team disclosure.
- [What’s New note](content/updates/2026-10-06-serial-mysteries-and-a-release-date.md) links the additions and announcement. Packages and lockfile unchanged.

### October 7, 2026 — staging, ensembles and editing

- [Billy Woodward](content/artists/billy-woodward.md) and [Afahria — The Wicked Worm](content/films/afahria-the-wicked-worm.md): complete first episode, inspected artwork, verified X, Showrunner / Fable partnership and preparation/blocking disclosures.
- [Bunny Patrol](content/films/bunny-patrol.md): original four-story release by Daniił Vołkaŭ, full playback and artwork; optional production unknowns explicit.
- [The Chronicles of Bone](content/films/chronicles-of-bone.md): Chapter Six full release and platform disclosure, separated from older models.
- [Gods Don’t Give Gifts](content/films/gods-dont-give-gifts.md): official trailer’s December 4 date and scoped team/duration disclosure; venues unverified.
- [What’s New note](content/updates/2026-10-07-staging-ensembles-and-editing.md): additions and Alex Patrascu’s Bruce McLaren documentary craft account, distinguishing archive, illustration, synthetic narration and human corrections. Packages and lockfile unchanged.

### October 8, 2026 — new worlds and festival winners

- Added [JUNKYARD KING — The Other Side](content/films/junkyard-king-the-other-side.md): complete Chapter 3 playback, original artwork, series authorship and scoped collaboration/support disclosures; Henry Daubrez’s announcement reconciled.
- Added The First Honest Day / Nikolay Shestak, SITARA / Abhik Banerjee and Looking For Perseida / Ernest Desumbila: official AAIFF results, original creator evidence, artwork, editorial context and scoped production disclosures; no complete-stream claims.
- Updated Pomegranate’s Best Concept recognition and Gods Don’t Give Gifts’ reported runtime / awards-plan context.
- [What’s New note](content/updates/2026-10-08-new-worlds-and-festival-winners.md) surfaces the additions and substantive updates. Packages, lockfile and release-age policy unchanged.
- Editorial removal: Asiri Ilu Awon Osu and its Mysterious Tech Studio / Tanwa Hameed profile were withdrawn at the editor’s direction the same day and recorded as an exclusion in docs/research-watchlist.md.

### October 8, 2026 hero layout correction

- Fixed a shared poster rule that overrode the homepage hero positioning. Poster artwork now fills the hero full-bleed like a still, with a darker scrim behind the title.
- Long titles use a smaller display size. The hero keeps its full-bleed, fixed-height cinematic layout rather than a two-column grid.

### October 9, 2026 — continuing worlds

- Added [Wendy’s Wonderful Dreamworld](content/films/wendys-wonderful-dreamworld.md) and [Christopher Gwinn / Grindhouse Glitch](content/artists/christopher-gwinn.md): three-episode context, verified full Episode 3 playback, inspected official artwork, verified X identity and episode-specific tool disclosures.
- Updated [Morgue Cat](content/films/morgue-cat.md) and Absurd’s profile with the October 8 Episode 2 release; earlier production evidence stays scoped to the project.
- [What’s New note](content/updates/2026-10-09-dreamworld-and-morgue-cat.md) surfaces the additions and release update. Application files, layout and dependencies unchanged.
- Also added [Apocalypses, Connections and Delays](content/films/apocalypses-connections-and-delays.md) and [Foka’s Planet](content/films/fokas-planet.md), with original full releases, inspected artwork and work-specific production unknowns; expanded Daniił Vołkaŭ’s profile.
- Clarified @juliewdesign_’s second-visual-artist role on JUNKYARD KING Chapter 3 against the maker’s direct episode-thread credit.

### October 10, 2026 — choices and compositions

- Added [KARMA](content/films/karma.md), Joss Monzoni’s October 10 horror short, with verified full playback and original artwork.
- Added [What is Real?](content/films/what-is-real.md) and [Kennex Ma](content/artists/kennex-ma.md): official festival release, category-specific Grand Prix and direct interview production disclosures. An older release newly discovered, not a new premiere.
- Updated Henry Daubrez with his exact Seedance 2.5 poster-composition technique and Jenny Krakovsky with the complete new Slop and Glory interview.
- [Dated note](content/updates/2026-10-10-choices-and-compositions.md) surfaces the additions. No layout, application, deployment or dependency changes.

### October 11, 2026 — planning shots and carrying proof

- Added [Witchcraft](content/films/witchcraft.md) and [Crop Confidential](content/films/crop-confidential.md), with full original releases (3:18 / 5:33), inspected artwork and September dates distinguished from October X excerpts.
- Updated Henry Daubrez’s artist profile with his direct Claude Code / Opus / Three.js previs disclosure; no assumed episode credit or savings.
- Expanded Backrooms Nemoris and Javi Lopez with direct interview evidence on manual prompts, continuous handheld sequences and layered sound editing.
- [Dated note](content/updates/2026-10-11-planning-shots-and-carrying-proof.md) also covers the official Higgsfield shortlist and voting deadline. No layout, application, deployment or dependency changes.

### October 12, 2026 — mecha, money and musical choices

- Added [Iron Orchids](content/films/iron-orchids.md): creator-linked 74:30 feature, original artwork, September release date and scoped Seedance / Dreamina disclosures.
- Added [An Honest Day’s Work](content/films/an-honest-days-work.md): Gossip Goblin’s October 11 complete short, sampled narrative/captions, credited timestamped release frame and explicit production unknowns.
- Added [Javier Fan / javiexmachina](content/artists/javiexmachina.md): authored music-video practice, original complete release and public Suno / Claude / Midjourney process, distinguishing development edits and conflicting counts from final production facts.
- Updated Cracked Chimes with Anthony Jegu’s exact official September monthly-competition award; expanded the Vołkaŭ and London profiles.
- [Dated note](content/updates/2026-10-12-mecha-money-and-musical-choices.md) surfaces the additions. No layout, application, deployment or dependency changes.

### October 13, 2026 — music videos as a format

- Added `Music video` as a fourth film format with an optional `musician` credit, a home-page Music videos rail, a films-page filter, a separate home stat and "New music video" labels in Latest. Music-video selection criteria are in docs/content-refresh.md.
- Added [I’M YOUR SLOP](content/films/im-your-slop.md) by javiexmachina as the first entry, after rechecking the original release, creator credits and release artwork; linked it from the artist profile.
- Application change (schema, catalogue helpers, home, films and Latest pages); no dependency or deployment changes.

### October 13, 2026 — songs, characters and directed worlds

- Added nine music videos: Chromatique, C’est de l’IA, Airplane Mode, Escape Velocity, Clodyssey, Bliss, P DOOM, The Seventh Reset and Stellorado. Original full releases, credited artwork, musician/project identities and work-specific disclosures are recorded; no human performer or undisclosed director is invented.
- Added six creator/project profiles: Extraltodeus, anabology / Claudia, Astra Blue AI, VØXELLE, schmede and Skye Freeman / Skyebrows, with verified original X links.
- Added the complete credited Malfoid — I Wasn’t Joking adaptation; updated Cornered’s exact Torino award and Henry Daubrez’s separate game announcement.
- The dated journal connects production lessons and distinguishes film releases from excerpts, interviews and live-stage production. Application, CSS, deployment configuration, packages and lockfile unchanged.

### October 14, 2026 — stakes, staging and synthetic singers

- Added The Offsite, Malfoid — Expecto Patronum and Mother Was A Fighter; a 29:14 Gavin Purcell / Fig documentary; Exile Protocol Episode 8 and Beurre Noir — Rum Baba; and three music videos: Sur mesure, Le ciel sous la peau and WAIST CØNTRØL.
- Added Eliott Mogenet, Aiden Guo, Gavin Purcell and S.A.V profiles with verified X links. Preserved creator-specific explanations, exact original production disclosures, unknown credits and upload-versus-discovery dates.
- Added nine inspected real release images/frames and a dated journal note. Expanded existing artist records, including anabology’s teaser/interface announcement without treating it as a full song release.
- Content-only refresh: no design, schema, package, lockfile or deployment-configuration changes.
- Updated schmede’s reported subtitle availability and the separately scoped moonlightbro adaptation credit.

### October 14, 2026 — homepage selection correction

Removed The Patchwright’s featured flag so it no longer replaces the fifth newest eligible artwork in the homepage carousel. The film remains in the collection. No CSS, template, layout or dependency changes.


### October 15, 2026 — worlds, performances and reference work

- Added eight catalogue entries: The Arc, INFERNO — The Series, Volta — Villain Era, Luccia, Houdini: Back from the Dead, Space Nation, Kira and Vanish Thread, each with inspected real official artwork or a credited release frame.
- Added six creator/studio profiles: Darin Stewart, Niccolò Savinelli / Realista, Lita Bosch & Pablo Maestres, Red Rock Films, Martin Weisz, and Damien Steck & Julien Petit. Expanded Extraltodeus, Absurd, Contanimation and anabology; updated the older Kira / Space Nation journal references.
- Preserved detailed production disclosures and unknowns: generation credits versus full budgets, human performance under Houdini’s generated appearances, composed INFERNO sound, music-video tool roles, and pilot delivery versus public episodes. New dated journal includes Finn McKenty’s reference-preparation practice without inventing a film credit or measured savings.
- Content-only refresh. No CSS, templates, application code, dependency, lockfile, deployment or audience changes. Patchwright remains unpinned.

### October 16, 2026 content refresh

- Three music videos: [Between Me and You](content/films/between-me-and-you.md), [in Humilitate](content/films/in-humilitate.md) and [KILL SWITCH](content/films/kill-switch.md), with original artwork, song/project credits and work-specific production disclosures.
- Series discoveries: [The Sage](content/films/the-sage.md), including its official seven-episode catalogue and complete Episode 7, and [Bone China](content/films/bone-china.md), with upload/share dates distinguished. [Morgue Cat](content/films/morgue-cat.md) adds Episode 3.
- Complete shorts: [Pursue Your Passions](content/films/pursue-your-passions.md), [MIND THE GAP](content/films/mind-the-gap.md) and [Malfoid — Draconia Malfoy](content/films/malfoid-draconia-malfoy.md), the combined anime cut with separate writer credit and ten caption variants.
- Three new profiles: [Kelly Boesch](content/artists/kelly-boesch.md), [Nightway Fantasy](content/artists/nightway-fantasy.md) and [Mike J Mitch](content/artists/mike-j-mitch.md). Existing Astra Blue, Vołkaŭ, Zack London and schmede profiles extended. [Dated journal](content/updates/2026-10-16-personas-rescues-and-inner-worlds.md) connects the additions. Content and credited media only; no design, application, dependency, configuration or audience changes.

### October 17, 2026 content refresh

- Four music videos: [Cutting Room Floor](content/films/cutting-room-floor.md), [NOW SERVING](content/films/now-serving.md), [Come a Little Closer](content/films/come-a-little-closer.md) and [Baby, You Flew](content/films/baby-you-flew.md). Original release links, musician/project identities, production support, human repair and tool roles are scoped to each work.
- [AMBIANCE](content/films/ambiance.md) and [Zorgon Explains Everything](content/films/zorgon-explains-everything.md) add complete narrative work; [HOLED](content/films/holed.md) adds verified Episode 4 playback and a direct Dreamina disclosure. September upload dates remain distinct from October shares.
- New profiles for [antic](content/artists/antic.md) and [Antonio Sabatella](content/artists/antonio-sabatella.md); existing creator profiles extended. [Candy](content/films/candy.md) adds the official Lumara finalist announcement, with the October 26 result still forthcoming.
- [Dated journal](content/updates/2026-10-17-selection-repair-and-the-finished-film.md) connects six new works and substantive existing-entry news. Five original thumbnails and one inspected, timestamped original frame. Content-only update; no layout, CSS, package, deployment or access changes.

### October 18, 2026 content refresh

- Three complete music videos: [Don’t Let Me Scroll](content/films/dont-let-me-scroll.md), [DOWNFORCE](content/films/downforce.md) and [Volta — Coming Home on Fire](content/films/coming-home-on-fire.md), with original playback, inspected real imagery, artist identities and work-specific production disclosures. Claudia’s separate audio-tool announcement is not retroactively assigned to film credits.
- Two narrative shorts: [Wrong House](content/films/wrong-house.md) and [Dominio](content/films/dominio.md). The latter adds [Jun Pabon](content/artists/jun-pabon.md), with September premiere and October discovery distinguished; missing optional crew/model details remain explicit.
- Expanded anabology, Extraltodeus, Vołkaŭ and schmede profiles; [dated journal](content/updates/2026-10-18-the-cut-and-the-world.md) covers the releases, human revision, audio-analysis claims, Freeman’s craft disclosure and soundtrack access. Four original thumbnails plus one credited finished-cut gallery frame.
- Content-only refresh. No CSS, layout, application, schema, dependency, lockfile, deployment-configuration or audience changes; no installations or upgrades.

### October 19, 2026 content refresh

- Added [Space Pirates — The Auction](content/films/space-pirates.md), anchored to the complete 5:39 Episode 6 with its scoped Pika plugin disclosure, and [La musique ne s’arrête pas](content/films/la-musique-ne-sarrete-pas.md), an October 8 full music video with exact maker-disclosed tools.
- Added [Pelagos](content/films/pelagos.md) and filmmaker [Zack Murray](content/artists/zack-murray.md) from the original Artlist release and linked creator portfolio. All three entries have inspected original release artwork.
- Updated C’est de l’IA with its English-subtitled version; documented Malfoid’s new continuation, continuity constraints, caption scope and soundtrack-download limit. Expanded three existing profiles and added a [dated journal](content/updates/2026-10-19-translations-and-continuing-worlds.md).
- Content-only refresh; no layout, CSS, application, schema, dependency, lockfile, deployment or audience changes. No installations or upgrades.

## October 20, 2026 refresh

Added five verified works: ClaudiaGI’s Demande à l’IA! and VØXELLE’s GOLDEN LIFE (S.I.) music videos; Gossip Goblin’s Escaping the Onion and 汗青 HQ’s StoryWeave shorts; and the older Lyrian Chronicles RIFT pilot with a profile preserving its six credited collaborators. Original complete releases, current playback, expanded descriptions, available captions and sampled scenes checked. Five real credited images inspected; Golden Life uses its released song cover and Demande uses a clean original frame near 3:40.

Expanded Cutting Room Floor’s planning/editing account from antic’s production essay; retained both scoped Pika and later Dreamina statements for Space Pirates without inventing their division of work; linked Malfoid’s complete Don’t Wait for Me Part 2 and WRATH soundtrack; distinguished The Sage’s forthcoming episode from the current complete release. Added a dated journal note. All 46 verified X profiles checked, including the two requested music-video discovery accounts. No CSS, layout, application, package, lockfile or deployment changes; no installs or Sites actions.

## October 21, 2026 refresh

Added Last Fly with Janky Mess’s directing/editing/sound profile and five named people filling multiple production roles, plus Magnific Studios’ Roots with verified complete 4:41 playback distinct from its 32-second preview. Updated The Sage to its complete 22:27 Episode 8, original October 20 upload, eight-episode studio catalogue and current artwork, retaining Episode 7’s scoped history. Added Malfoid’s complete Part 3, French-caption and pacing disclosures; anabology’s Euclid voice/animation workflow; and Gwinn’s October 24 premiere announcement as forthcoming. Dated journal and three inspected original release images added.

All 47 verified artist X profiles checked, including Extraltodeus and anabology. Original full descriptions, relevant maker replies, official studio catalogues, current players and sampled scenes checked; unknown optional production facts remain explicit. No complete critical-viewing claims. No accepted content left in a research-only state. Content/media/summary changes only; no source, CSS, layout, package, lockfile, deployment or audience changes, installations or upgrades.

## October 22, 2026 refresh

- Added five complete music videos: [PsychoPsypher](content/films/psychopsypher.md), [ANY DAY NOW — The Robots in 1959](content/films/any-day-now-1959.md), [Somewhere Along the Way](content/films/somewhere-along-the-way.md), [Universal High Income](content/films/universal-high-income.md) and [WAIT TILL YOU SEE IT](content/films/wait-till-you-see-it.md). Original release credits, real artwork, current playback and disclosure boundaries checked.
- Added [Blurred Horizon](content/films/blurred-horizon.md), its six original episodes and director-specific credits, and [The Toaster Rebellion](content/films/the-toaster-rebellion.md). New profiles: [Jeff Synthesized](content/artists/jeff-synthesized.md) and [Eddie Jacobson / Evil Eddie](content/artists/eddie-jacobson.md). Austin awards verified at the original festival.
- [Steelay](content/films/steelay.md) now has a confirmed October 21 theatrical opening. Afahria Episode 2, Malfoid Part 4, Nexus staging/cost disclosures and BOSS’s BBC production interview extend existing entries. Sky Beneath the Skin links from the existing Le ciel sous la peau entry, avoiding duplication.
- [Dated journal](content/updates/2026-10-22-worlds-built-to-a-song.md) connects the update. Refresh edits are content, credited media and summaries only; no CSS, rendering, package, lockfile, deployment or audience changes, installations or upgrades. The separately committed Node requirement change is retained as the base commit.

### October 23, 2026 content refresh

- Added [CHUMBO](content/films/chumbo.md) with full release, named credits, maker-reported scale and continuity/compositing techniques.
- Added [Luke Mazey / Slophouse](content/artists/luke-mazey.md), [The Reformation Room](content/films/the-reformation-room.md) and BIA’s [Solo Reign](content/films/solo-reign.md): original released series/music video, direction, artwork and scoped disclosures.
- Added [COLD OUT THERE](content/films/cold-out-there.md) from the original complete horror-short release.
- Updated [WHITEPILL — Universal High Income](content/films/universal-high-income.md) at its existing URL with the new full production record; final tools, discarded tests, human revisions and scoped costs are distinguished.
- Confirmed [Sanxingdui’s Chinese cinema opening](content/films/sanxingdui-future-past.md); added [Gods Don’t Give Gifts’ announced AGC partnership](content/films/gods-dont-give-gifts.md) and Kelly Boesch’s work-specific storytelling experiment.
- [Dated journal](content/updates/2026-10-23-drops-dancers-and-a-final-cut.md) connects the substantive changes. All accepted content is canonical; application, styles, packages and deployment setup are unchanged.

## October 24, 2026 content refresh

- Added five complete music videos: [Accélère!](content/films/accelere.md), [Nobody’s Watching](content/films/nobodys-watching.md), [AFTERIMAGE](content/films/afterimage.md), [Space Between Us](content/films/space-between-us.md) and [I Choose You](content/films/i-choose-you.md). New profiles establish [Teally / Teallyz](content/artists/teallyz.md) and [LadyWasabi / LouieVerse](content/artists/lady-wasabi.md). Original full descriptions, current playback, credits and six real release images checked; older upload dates remain explicit.
- Updated [RIFT](content/films/lyrian-chronicles-rift.md) to complete 36:48 Episode 2 while preserving the pilot; added Malfoid’s complete Part 5 and its writing/caption account. Alternate Chromatique, C’est de l’IA and La musique access links remain attached to existing entries.
- Added Nexus’s project-specific Theo Dudley credit and spatial-storyboard method, plus Vołkaŭ’s original published interview; Gwinn’s 18:00 CEST premiere remains forthcoming at the refresh. Exact versions, human vocal credits, full crews and costs stay unknown where undisclosed.
- [Dated journal](content/updates/2026-10-24-songs-and-returning-worlds.md) connects the substantive additions. All 49 existing verified X profiles, including Extraltodeus and anabology, loaded and recent posts reviewed; the two newly verified creator profiles were checked as well. Content/media/summary changes only: no CSS, layout, application, package, lockfile, deployment setup or audience changes, and no installations.

## October 25, 2026 content refresh

- Added Astra Blue AI's [What Am I To You](content/films/what-am-i-to-you.md), DotPockett's [Seal The World](content/films/seal-the-world.md) and the [DotPocket / DotPockett profile](content/artists/dotpockett.md). Full releases, creator identities, available captions, current playback and disclosure limits checked; a separate musician is not invented where uncredited.
- Added the older complete [WRATH: Adventus](content/films/wrath-adventus.md) narrative and its new Italian-caption version. Maker-reported finalist status remains distinct from a festival-confirmed result.
- Updated [Malfoid](content/films/malfoid-i-wasnt-joking.md) to its complete 9:50 combined cut, preserving scoped writing credits and individual-part history. Updated [Foka's Planet](content/films/fokas-planet.md) to complete 5:14 Episode 2, retaining Episode 1.
- Expanded Gwinn's artist page with Treasure of the Himalayas' actual opening teaser, Peter Hyoguchi's named roles, Midjourney images and Seedance 2.5 / Dreamina video. Future longer episodes and feature remain plans.
- Five original release images inspected; [dated journal](content/updates/2026-10-25-requests-resistance-and-returning-casts.md) connects the substantive changes. All 51 existing verified X profiles checked, explicitly including Extraltodeus and anabology; the newly verified DotPockett profile was also checked. Content/media/summary changes only, with no CSS, layout, application, package, lockfile, deployment setup or audience changes and no installations.

## October 26, 2026 content refresh

- Added ClaudiaGI’s [Make Love, Not Prompts!](content/films/faites-lamour-pas-des-prompts.md), with complete original release, Claude/H3 disclosures and carefully scoped electricity estimate, and Gossip Goblin’s [AI Psychosis](content/films/ai-psychosis.md), with original full X release and unknown production details explicit.
- Updated [Bone China](content/films/bone-china.md) to complete 9:28 Episode 2, retaining Episode 1 history; added Malfoid’s complete 2:39 Daphne Greengrass continuation without changing the combined cut’s main link.
- Confirmed [The Fall’s OPUS nomination](content/films/the-fall.md), distinguished from an award result, and added the maker-reported [I Choose You](content/films/i-choose-you.md) song-streaming announcement. Magnific’s artist notebook adds Patricia Camuñas’ work-specific Seedance 2.5 / ElevenLabs Music v2 production method with separate poster-reference scope.
- Three original release images inspected; [dated journal](content/updates/2026-10-26-companions-and-controlled-images.md) connects the updates. All 52 verified X profiles checked, including Extraltodeus and anabology. The advertised Recon Six full work could not be identified from its channel-only link and focused searches, so no invented film entry was added. Content, media and editorial summaries only; no layout, CSS, application, dependency, deployment or audience changes or installations.

## October 27, 2026 content refresh

- Added three complete music videos: [FREE MONDAY](content/films/free-monday.md), [One Foot Out](content/films/one-foot-out.md) and [Human Opinion…Irrelevant / Resistance Is Futile](content/films/resistance-is-futile.md). Original descriptions, complete playback, caption text and work-specific tools checked; scopes, costs and affiliate promotion remain distinct.
- Added [Ato de — Later](content/films/ato-de.md) and [The Tool](content/films/the-tool.md), with older upload dates and essay form explicit. Official Lumara news updates [Candy](content/films/candy.md) and the Slophouse profile.
- Added accurately scoped profiles for [HydeSynister](content/artists/hyde-synister.md), [Funny Story Musicals](content/artists/funny-story-musicals.md) and [Odair Faléco](content/artists/odair-faleco.md). Faléco’s individual work remains separate from his existing Moori collaboration.
- Updated [Space Pirates](content/films/space-pirates.md) to complete Episode 7 with new real artwork and retained Episode 6 history; Henry Daubrez’s Episode 4 production note records a continuity problem without claiming release.
- Six original artworks inspected; [dated journal](content/updates/2026-10-27-what-we-keep-and-what-we-postpone.md) connects the substantive update. All 52 existing verified X profiles checked, explicitly including Extraltodeus and anabology. Content/media/summary changes only; no layout, CSS, application, dependency, deployment or audience changes or installations.


## October 28, 2026 content refresh

- Added four complete authored music videos: [Volta — Omnia](content/films/omnia.md), [Who Gets Tomorrow](content/films/who-gets-tomorrow.md), [Imagine More](content/films/imagine-more.md) and [Without You](content/films/without-you.md). Original releases and work-specific model/lyric/cameo scopes checked; exact undisclosed roles remain unknown.
- Added [SMOKE](content/films/smoke.md), with its full named team, role-specific models and practical continuity record, and [Odyssey — The Oath](content/films/odyssey-the-oath.md), with complete Episode 1, measured runtime and attributed director/studio production account. Added [Dev Walker / GLUMLOT](content/artists/dev-walker.md).
- Added [Jacopo Zanetti / Jaiostudios](content/artists/jacopo-zanetti.md), [What’s the Job?](content/films/whats-the-job.md) and the older 2025 [The Twin Earth](content/films/the-twin-earth.md). AAIFF's original results verify Best Visual; the two films retain separate tool inventories and publication dates.
- Added Malfoid's complete 3:21 Better Taste continuation to its episode guide, preserving first-episode entry. Gwinn's Part Two remains announced; Woodward's new professional role is attributed to his own announcement. Seven existing artist profiles extended. [Dated journal](content/updates/2026-10-28-the-roles-we-choose.md) connects the substantive changes.
- All 53 unique existing verified artist X profiles checked, including Extraltodeus and anabology; newly credited Dev Walker and Jaiostudios profiles checked separately. Eight real release images inspected. Today's refresh changes content/media/editorial summaries only and preserves the separately committed series implementation; no application, CSS, layout, package, lockfile, deployment setup or audience edits or installations.


## October 29, 2026 content refresh

- Added Sho AI Studio’s [ATLAS](content/films/atlas.md), [ATLAS — NEXT](content/films/atlas-next.md) and [RAIDEN](content/films/raiden.md), with 16 verified full original parts and first-part starting links. Added A. Cole / Urban Novel Studios’ [The Way It Is](content/films/the-way-it-is.md), with nine complete originals and the creator/writer credit recovered from the opening descriptions.
- Added the older complete [The Sea Breeze Between Us](content/films/the-sea-breeze-between-us.md) romance and three authored music videos: [We Fight On!](content/films/we-fight-on.md), [Claudia × a16z](content/films/claudia-a16z.md), and [JeffTriesThings’ untitled music video](content/films/jeff-untitled-music-video.md). Added three accurately scoped creator/studio profiles. Eight original release images downloaded and inspected.
- Added Fryant’s brief Halloween episode to the existing anthology guide, English-captioned Tailored access to Sur mesure, an attributed frame-anchor process note and a dated exhibition-source note. [Dated journal](content/updates/2026-10-29-worlds-that-continue.md) connects the substantive changes.
- All 55 existing verified X profiles checked, including Extraltodeus and anabology; newly verified JeffTriesThings checked separately. Original full descriptions and players verified for all 25 newly catalogued series episodes. Lyric/visualizer releases excluded on form, not missing optional credits. Content/media/editorial changes only; no layout, CSS, application, package, lockfile, deployment setup or audience changes or installations.

### October 30, 2026 — dreams, candy and impossible studios

- Added the complete [Mirror9: The Hollowing](content/films/mirror9-the-hollowing.md), a [Higginswerx profile](content/artists/higginswerx.md), and named original creation/screenplay credits; kept the maker’s model and “around 3k” account attributed with unknown currency and scope.
- Added [The Feeling Farm](content/films/the-feeling-farm.md), [The Knitting](content/films/the-knitting.md) and [Boo Hag](content/films/boo-hag.md), with current original playback and inspected real artwork. Kept Knitting’s 57-second narrative distinct from its quoted vendor demo and Boo Hag’s June release distinct from the October reshare.
- Added VØXELLE’s [I REMEMBER TOMORROW](content/films/i-remember-tomorrow.md) and [LØSE YOUR MANNERS](content/films/lose-your-manners.md); distinguished the published video cuts from longer Suno songs and scoped V6 to music.
- Updated KARMA’s CapCut campaign disclosure, Cracked Chimes’ maker-reported CSFCCA selection and DOWNFORCE’s song-platform announcement, with the [dated journal](content/updates/2026-10-30-dreams-candy-and-impossible-studios.md). No design or application files changed.

### October 30 — journal presentation correction

- Restored the October 30 journal’s existing image-card grid and artist sidebar through nine canonical `films` references and eight `artists` references, with editorial section headings. Reused the already credited artwork and existing template.
- Documented mandatory journal reference reconciliation, built card/sidebar counts, loaded-image checks and visual inspection before and after publication in AGENTS.md and docs/content-refresh.md. The refresh automation receives the same requirement; its schedule, privacy rules and Cloudflare target remain intact.

### October 31, 2026 — masks, memories and returning worlds

- Added three complete music videos: On a le temps, The Cake Is Not a Lie and Everything Blue, with work-specific credits and production disclosures.
- Added The Moustache Job, Dino Demolition Squad (also linked in Nexus), Treasure of the Himalayas with its released Part Two, and the studio-documented feature The Yellow Knight; introduced Brian James Gage / Magic Engine Studios. The feature’s official full upload is playable at 1:12:46; its studio-listed 77-minute runtime is separately attributed.
- Added Malfoid’s I Was Joking Part 3 and recasting account, corrected Candy to Lumara Grand Prize against dated official evidence, recorded The Offsite’s maker-reported shared contest win, and added JeffTriesThings / Higginswerx craft notes.
- The dated journal explicitly references 11 catalogue works and 12 credited artist/studio profiles. Journal cards, artist links and loaded imagery were checked in the rendered note.

### November 1, 2026 — voices, performances and a free epic

- Added three music videos: ClaudiaGI’s Qu’est-ce qu’elle a que j’ai pas?, Skyebrows’s Can’t Avoid Malfoid and Korgamiai’s A Million Malfoids. Collaborators, exact disclosed tools and unresolved musician/role fields remain work-specific.
- Added Stalk, When Death Whispers Your Name and Vołkaŭ’s descriptively titled rubber-duck short, plus festival-exhibited Mianmian. Introduced 88probs, Korgami AI and Yingjie Chen profiles. Seven credited real artworks inspected.
- Updated Odysseus’s free full-film access, Malfoid’s complete Part Four and CHUMBO’s later, differently scoped production figures. Space Pirates Episode 7 was already covered and was not duplicated.
- The dated journal explicitly references ten works and ten credited artist profiles, with the existing grid, sidebar and section headings. Content-only refresh; packages, application and deployment configuration unchanged.

### November 1 — Obliteration addition

- Added [Obliteration](content/films/obliteration.md) and [Samyaza Speaks](content/artists/samyaza-speaks.md), with the complete original 5:10 player, inspected real artwork and sourced accounts of visual scale, dramatic contrast and fictional language setting. Venice platform credit is kept separate from unknown models, crew and commercial terms.
- Extended today’s journal to eleven canonical work references and eleven credited artist references, preserving the existing entries and imagery. No application, package or deployment changes.

### November 2, 2026 — Festivals and competitions

- Added a Festivals section (/festivals/) for AI film festivals and competitions that publish their results, grouped into Open for entries, Coming up and Results. Phases are computed from each edition's dated milestones at build time and again in the reader's browser.
- Added fourteen records: Lumara, Higgsfield Global Film Festival, Future Vision XPRIZE, Runway AI Festival, Chroma Awards, Curious Refuge AI Horror Film Competition, Astana AI Film Festival, Austin AI Film Festival, OMNI, AI Film Festival Japan, Torino Underground Cinefest: AI Visions, Reply AI Film Festival, World AI Film Festival and AI for Good Film Festival. Dates, rules and results were checked against organiser sources on November 2.
- Artist pages list Awards & selections and film pages Festival recognition, drawn from the festival records. Twelve existing journal notes now reference the festivals they discuss.
- Traced every result to its official release and added 63 winning films and 58 artists, nearly all with credited official thumbnails and playable YouTube or Vimeo links. Seven existing winners (A Face Only a Mother Could Love, The Well, TAIRELL ISN'T REAL, Costa Verde, Papernaught, SITARA, Looking for Perseida) now play in full. Trailers, adverts and visual studies that won are linked from their results rather than added as films.
- Redesigned the festival page: one edition per tab, winners as playable cards (a work with several awards shares one card), honourable mentions and selections as compact lists, then a key-dates timeline and edition details.
- Corrected the WAIFF 2026 results: the organiser's prize list puts each category after its film, so Costa Verde won Best WAIFF Film and Best AI Fantasy Film.
- Added a dated journal note, Festival winners you can watch.
- Schema, pages, styles and docs changed in this explicitly requested task; packages and deployment configuration unchanged.

### November 2 — daily editorial additions

- Preserved the existing Festivals section, all fourteen festival records and today's Festival winners you can watch journal; extended that journal with its prior eleven film/artist references and fourteen festival references intact. It now has fourteen works and fifteen credited artist profiles.
- Added [The Toy Mender](content/films/the-toy-mender.md), Kelly Boesch's complete two-minute short, with real original artwork, Seedance disclosure and Dreamina creative-partner context. Added Malfoid's complete I Was Joking Part Five, with its original title, 3:12 runtime, twelve caption variants and maker's confidante-writing account.
- Added Obliteration's newly disclosed visual starting point and JeffTriesThings' four-clip, 39-frame overlap technique. Unknown versions, credits and painting attribution remain explicit; no demo becomes an extra film or music-video card. Content/media/editorial notes only; no festival, application, dependency or deployment setup changes.

## November 3, 2026 refresh

Added Daniella Raphael and the complete 8:52 first episode of Dr. Jekyll and Mr. Hyde; Bon débarras (Good Riddance!), the 3:11 ClaudiaGI music video; and Gossip Goblin’s The Rise of Zobo Zanzada (2:26). Each has original release artwork and scoped production facts. Existing Absurd, Extraltodeus and Zack London profiles now link the works; anabology’s notebook adds the attributed Seedance 2.5 isolated-vocal method. A new dated journal explicitly references all three works and five represented creators/studios. The November 2 festival report and all festival records remain unchanged.

## November 4, 2026 refresh

Added six complete releases: ALMA: The Nomad Saga (10:43) and filmmaker Riz Esentaev; Gavin Purcell’s What Do You Want to Be? (36:19); AERO / Touch Glass (3:19.7); NoiraDEVIL’s Upgraded 2 (4:02) and a verified artist profile; THE APP SAYS WAIT (3:18); and Vibe Check (2:11, corrected upload). Each has inspected original artwork, direct sources, an authored inclusion rationale and scoped production facts. ALMA’s conflicting original credits and AERO’s partial API list-price accounting stay explicit.

Added Afahria Episode 3, Malfoid Part 6 and its corrected viewing-order playlist, Treasure of the Himalayas Part Three as coming soon, and CHUMBO’s four-reference / 17-second Seedance Pro 2.5 shot breakdown. Added the maker-linked November 10 Gods Don’t Give Gifts advance screening at AMC Century City 15, with organiser, full/waitlist status and admission limits explicit. The dated journal explicitly references all eleven works and twelve represented creators/studios. Earlier journals and all fourteen festival records remain intact. No application, styling, dependency, lockfile or deployment setup changes.

## November 5, 2026 festival refresh

Added BIFAN’s Bucheon Choice AI Films strand and the organiser’s 2024–2026 results, plus More Tears Than Harm and filmmaker Herinarivo Rakotomanana. Confirmed Chroma’s January 7 deadline in its official rules and added the exact Torino AI Visions dates from the festival’s FilmFreeway listing.


## November 5 editorial refresh

Added Ça tourne ! by Extraltodeus, credited to the ClaudiaGI music project, with the original artwork and the maker’s explanation of Claude’s role. Updated anabology’s profile with Glif’s Claudia casting announcement. The journal note is Turning and casting.

## November 6, 2026 editorial refresh

Added Earth Fall 2763, four Thousand Words FilmS entries with both River Mother and Tall Beasts installments, and The Last Nursery of Elderwall. Added profiles for Domain Filmes A.I, Thousand Words FilmS and LedertsWorld Studios, with original release artwork and source links. The journal note is Worlds with consequences.

## November 6, 2026 festival catalogue backfill

- Reconciled the existing award rows across the festival collection. Added 30 films and 29 credited filmmaker or studio profiles across seven festival records, including nine Bucheon films with official programme stills.
- Updated the festival watch to apply daily discovery and signed-out Chrome Incognito checks to new and historical results. Verified festival screenings can enter the catalogue with credited artwork while public full-film playback is unverified.
- Documented remaining evidence gaps and exclusions in the research watchlist. The [backfill journal](content/updates/2026-11-06-festival-winners-backfill.md) highlights six additions.

## November 6, 2026 Gossip Goblin credits

Added the sourced Gods Don’t Give Gifts cast and crew breakdown to Zack London’s profile, surfaced Pomegranate there, and added the short’s voice, animation and post-production notes. The journal note is The people behind Gossip Goblin.

## November 7, 2026 editorial refresh

Added Extraltodeus’s Au cas où and LedertsWorld Studios’ Elderwall: Origins, and documented the Ankara Film Festival screening and official production disclosures for A Woman Asleep. The journal note is Altered bodies and new screens.

## November 8, 2026 editorial refresh

Added the complete Treasure of the Himalayas Part Three and its co-production disclosure, and documented the Signes de Nuit French premiere and Cottbus programme dates for A Woman Asleep. The journal note is A third chapter and a French premiere.

## November 9, 2026 festival refresh

Recorded all 18 AI Film Festival Japan 2026 awards. Added eleven screened films, their filmmaker credits and ten pieces of official programme artwork.

Playback follow-up: verified the official releases of The Finding (DeoVR), A Message for the Butterfly and PUNCHLINE (YouTube). Their film pages and the Japan festival award cards now provide playback.

## November 9, 2026 editorial refresh

Added Vikki Bardot’s account of how she and Alkan Avcıoğlu developed A Woman Asleep, with a linked interview and the journal note Writing a shared experience.

## November 10, 2026 editorial refresh

Added ClaudiaGI’s Qui a tiré la chasse?! with Extraltodeus’s original full release, credited artwork and the journal note A bathroom as a pop stage.

## November 11, 2026 editorial refresh

Added Tu me calcules pas, the Quentin du PC music video by Extraltodeus, with its original player, credited artwork and the journal note Left on read.

A second November 11 update added Forever | Special Episode, the two-part Storm-Born and Yuri’s AI opera, plus an Absurd production note on retaining actors’ voices. The journal note is Camera plans and voices.

Added Claudia’s Fable with its official final cut, credited still and the production record of the song replacement and second pass. The journal note is Claudia turns the page.

## November 12, 2026 festival refresh

Verified full-film playback for Rain, Tokyo Imitation, Tokyo New Wave and Tokyo Echo. Added TechTalkNavigator and the awarded EISENRITTER compilation, with the existing CapCut Award linked to that cut.

Updated Torino Underground Cinefest’s Deadline B to November 27, as published on its FilmFreeway listing.

## November 12, 2026 editorial refresh

Added The Trials, LATE, Raphael, For The Record, Grieving Freshies and four music videos: Pas calculé, The Words You Never Said, an untitled JeffTriesThings release and Christmas With Myself. Added Hal Watmough and Mateo AI Studio profiles. Updated Exile Protocol with Reckoning, A Woman Asleep with the Cottbus screening response, and Obliteration with its Episode 2 teaser. The journal note *A quill toss and a reckoning* also records Monique Pryce’s disclosure about directing a dialogue scene from her Beethoven feature.

Verified the original Edit9 player for LATE and added Domain Filmes A.I’s full cuts of After Impact, Black Horizon and Black Horizon Ancestral.

## November 13, 2026 editorial refresh

Added AIST’s ARTIFICIAL, TechTalkNavigator’s Immune Prime and MINIMA’s kusarabi, plus a profile for MINIMA. Updated Storm-Born and CHUMBO with sourced reference, staging and sound-production details. See *What the reference carries* in the journal.

Refreshed the homepage lineup with The Trials, Pas calculé and ARTIFICIAL. The daily editor now compares new additions with current picks before publishing.

The homepage now pairs Fable’s storybook musical with MINIMA’s experimental kusarabi. Featured picks are reviewed for originality, craft and variety across the lineup.

Rebuilt the Nexus guide in creator-confirmed release order, restored the missing early stories and The Last Whales of Caldera, and documented the conflicting upload number and title variants. Featured Prison Break — Part I and recorded its crew and two-pass animation workflow. See *When Nexus stories meet* in the journal.

Expanded the Prison Break production notebook with PJ Ace’s reported labor and animation cost split, design-reference workflow and the status of his character-audio guide.

## November 14, 2026 editorial refresh

Added antic’s Dream Tape and Kelly Boesch’s Before I Knew. Updated Apocalypses, Connections and Delays with the creator’s full Episode 5 release. See *What the cut keeps* in the journal.

Added TUPACABRA’s upcoming Nuremberg with the credited trailer and attributed feature plans, and JSFILMZ’s complete DEADRISE with the five-day workflow and sound editing credit. Added profiles for both creators.

## November 15, 2026 editorial refresh

Added the Nexus team’s character-voice workflow to Prison Break — Part I, antic’s editing disclosure to Dream Tape, and Roninfilm’s Part One listing to the Treasure of the Himalayas episode guide. See *A voice across the cut* in the journal.

## November 16, 2026 festival refresh

Added AI Movie Awards with the twelve published London results and the official March 2027 call. Six winning films have newly verified full-film players, three link to existing records and Henry has a festival screening record. The journal lists the nine winners with full releases.

## November 16, 2026 editorial refresh

Added Gossip Goblin’s Carnal Pursuits from the original 2:57 release, clarified the three-part scope of the Nexus Prison Break budget, and verified the playable Part One cut of Treasure of the Himalayas. See *A budget across three parts* in the journal.

## November 17, 2026 editorial refresh

Added Direct the Machine’s You’re Too Young to Remember and its shot-by-shot production record. The homepage features its two-period music video in the Claudia slot.

Moved You’re Too Young to Remember into the opening homepage slot and added a separate two-day limit for the lead slot.


## November 18, 2026 — an intimate short and a filmmaker portfolio

Added Nathaniel Chan / xdeconstructed and his August 2026 short Midnight Snack after checking its original portfolio player, synopsis, 1:06 runtime and credited artwork. The separate 100-minute Dreamina Originals series remains in development. Chan’s profile distinguishes Kyoso’s named collaboration credits from the short’s undisclosed cast and tools.

## November 18, 2026 — journal and discovery repair

Restored authored journal coverage for November 17’s You’re Too Young to Remember and November 18’s discoveries. Added Gossip Goblin’s complete 2:56 Furry Virus after resolving its alternate social title in the original Shorts catalogue. Recovered HOLED Episode 6: The Last Good Copy (November 16) and Space Pirates Episode 8: Family Sharing (November 3), with full original descriptions, current playback and episode-specific credits. Added Extraltodeus’s complete Emballé, c’est pesé with attributed production tools, local-generation electricity claim and clip-feedback technique, plus Christopher Fryant’s May 2024 Icarus with its Wave System / Musicbed credit.

Repaired the maintenance workflow: meaningful new entries now require journal coverage; selected verified public X evidence survives handoff privately; a capped direct lookup can recover known missing posts; fair rotation and repeated-page detection prevent a partial creator group from monopolizing discovery. Existing API budgets, privacy rules, schedules and dependency pins remain in place.


## November 19, 2026 festival refresh

Added OPUS Film Awards with its eleven published first-edition results. Nine awarded works link to canonical records: seven new films or music videos and two existing entries. Added seven filmmaker profiles, preserved The Siesta Job’s co-creator credit, and verified its complete 2:45 CLOWD/Rad release. Six new entries have festival-screening evidence with full playback still unresolved; private YouTube access failed, so no untested stream was promoted. The journal lists all nine works and ten credited makers. Updated WAIFF’s Cannes 2027 submission route and January 31 fee-stage deadline.

## November 19, 2026 editorial refresh

Added GlassWeaver Productions’ SALT Episode 1 and AAAAAIGC’s September DROPFALL Episodes 1–2 cut, keeping discovery and release dates separate. Verified original full players for Department of Good Memories and Kakehashi, and added Kiessling’s handwriting/continuity method and credited landscape still. Added Afahria’s complete November 18 What’s in That Birthday Cake?! release without inventing its episode number. The journal note Returning to the scene links all five works and creators. Department of Good Memories now opens the homepage; retained feature dates remain unchanged.


## November 19, 2026 — five featured picks and festival playback repair

Restored the homepage to exactly five editorial picks, retaining their original start dates and shifting new choices into a fixed-size lineup. The page schema and built-page check now reject any other count. Updated the daily and festival task instructions without changing their schedules.

Searched all 56 festival-linked records lacking Watch now status, alongside the 95 already categorized as playable. Corrected 13 to verified public playback: Oni-Slaying Maiden IV: The Gunner, Ticket to Neverland, The First Honest Day, The Tree, The Hidden Tremor, The Man behind the Cartoon, RendAI-vous, ROAR, Soulless, THE COAT, Lullaby, GIRLS / DEMONS and HUNGER. Added original credited frames for THE COAT and HUNGER, the LostJoker release identity, and Shestak’s named Russian dub cast and disclosed tools. The dated journal references all thirteen films and creators. The research watchlist records each remaining result and verification limit; candidate links and trailers are not claimed as verified complete releases. Removed FRIENDS’ magazine article from its film-player action.


## November 20, 2026 — continuing worlds and a revised theatrical window

Added Isaac Rodriguez and The House of Amun with all ten originally numbered episode releases, preserving the announced November 25 two-hour feature version as forthcoming. Recovered HIVE’s VACANCY and KNOCK from Vołkaŭ’s original channel, plus his November 1 Tau Bureau feature and They Never Made It short. Verified SIMUL/ACTION #1 and BALLAST’s full public players at 9:01 and 7:06. Updated Zack London’s profile with the original documentary’s voice, compositing, editing, score and Foley evidence; corrected Gods Don’t Give Gifts to the official January 22, 2027 wide opening. Added Danioros’s explicitly provisional sequel announcement. The dated journal links all eight discussed catalogue works and seven makers.

Rotated the three November 13 features one for one while retaining the two newer picks and their start dates; the homepage remains at exactly five. The X handoff transferred five selected public URLs, with partial source coverage preserved rather than called complete. Non-X discovery used original creator release lists, portfolios and selected festival-player rechecks. Audio/composition experiments and unverified cut candidates were not promoted to completed directed films. No X browser/API reads, account changes, dependency updates or application/design edits occurred in this journal run.

## November 20, 2026 — sharper artwork and a revised research policy

Replaced 28 low-resolution covers with larger versions of real, credited artwork. Fourteen letterboxed 480 x 360 YouTube thumbnails and three covers previously taken from festival or showcase pages now use the uploads' 1280 x 720 thumbnails. Founder Mode, Kitsune, Nothing Gold Can Stay and The Frozen Field use their 1280 px Vimeo thumbnails. Seven X releases (Baby, You Flew; Malfoid: Expecto Patronum; P(DOOM); Seventh Reset; The Offsite; WAIST CØNTRØL; Kusarabi) now use the creators' original full-size video posters instead of small sampled frames. Forever's special episode, Tu me calcules pas and Vanish Thread keep their existing frames because their posters are a text card, an interface screen and a title card. `scripts/artwork.mjs` lists narrow, letterboxed, oversized and missing artwork for future runs.

The research rules now distinguish account safety from domains: APIs and keyless public endpoints come first, the user's own signed-in browser is never used for YouTube or X, and the signed-out in-app browser may open a limited number of specific pages after a sign-in check. No dependency, layout or design changes.

## November 20, 2026 — afternoon playback check

The YouTube audit found two catalogue players no longer public. Jodie Heenan re-released Guardians of the Burrow on her channel on November 4; the film page now plays that upload with its current thumbnail and updated maker notes. Gossip Goblin's full upload of The Patchwright is no longer public and no other official full release was found, so it moves from Watch now to Released, with the official trailer listed as a source. The homepage slate is unchanged.

## November 21, 2026 — a third Babel film and a mecha finale

Added HUSH, Daniił Vołkaŭ's third HIVE film, to the series and promoted HIVE to the homepage's opening slot; the other four picks keep their dates. ATLAS — NEXT gains its November 7 Part 7 and November 21 Final from Sho AI Studio's channel. Added Astra Blue's AGI BEFORE GTA6 music video with its original release artwork. The YouTube audit found The Gift's full upload no longer available and no replacement on the studio channel, so it moves from Watch now to Festival screening. The dated journal links all four works and their makers. Francesca Fini's Second Voice serial (a static-image audio drama) and an unattributed Claudia fan video were reviewed and not added.

## November 22, 2026 — a clay army, an Elderwall prequel and two music videos

Added Thousand Words FilmS's new series The Clay Legion (Episode 1, November 21) and placed it first on the homepage slate; You're Too Young to Remember leaves the slate and the other four picks keep their dates. Added LedertsWorld Studios' Elderwall prequel Veyara and Her Dragon, Danioros's August short Do Not Wake Her (from the original X release, with its full-size video poster), NoiraDEVIL's Not Going Down Today and javiexmachina's PUT THE CHIP IN. The Chronicles of Bone now cites Magnific's November 20 interview with Kavan the Kid. The dated journal links all six works and their makers.

## November 23, 2026 — contest shorts, a red wolf and a siege in the Taurus

Added four Higgsfield Talent Contest shorts: Allan Ripley's OTSUKAI, Jun Pabon's They Said, Francesca Fini's The Ark and Seven Domes by Leandro Mera (new artist, released by Cráneo Films). Added Thousand Words FilmS's 43-minute The Red Wolf and The Diary of Father's new series Kuvâ-yi Milliye (Episode 1, Toroslarda Kuşatma). GOOD BOY notes Magnific's Part II trailer. OTSUKAI opens the homepage slate; Department of Good Memories leaves it and the other four picks keep their dates. Ticket to Neverland, Tokyo Imitation and A Message for the Butterfly now use their 1280 px YouTube release artwork. The dated journal links all seven works and their makers.

## November 23, 2026 — deep watch: a Melbourne festival, a two-hour anime and features back in play

Added the DISRUPT AI Film Festival (TBWA Australia; 2026 results from the November 18 Melbourne gala) with its four winners, Everything Soft, Daylight Saving Time!, QWERTY and Ding!, each playing from the festival's own uploads, and their four makers. Added DELINE PRIME's 117-minute anime feature 星の唄が聞こえる; Wonder Studios' Goldfish Mayhem (Junie Lau), KITA (Jidenna) and 88 (Junky Cream); Magnific's Before the Show Episode 1 and Kling's REDLINE (Stephane Benini); and Hooroo Jackson's Lucky Stars. The YouTube upgrade batch checked 28 older records: Another, Plume, BANISHED, KITSUNE, Website, Waste to Energy, The Black Box, Total Pixel Space, Where Do Grandmas Go When They Get Lost?, A Million Trillion Pathways, five Hooroo Jackson features and Where Knights Fall (Vimeo) now play from the makers' or official publishers' uploads; Non Player Combat lists its four episodes and Beyond Wukong gains episodes six to ten from Mango TV's channel. Ten covers now use 1280 px release artwork. The YouTube registry adds seven channels. The dated journal links all 23 discussed works. The homepage slate is unchanged.

## November 24, 2026 — Good Boy Part II, Prison Break Part II and Hazama in full

Added Dair Karakeev's Magnific-commissioned series Good Boy Part II (Episode 1, You Don't Know Jane, 32 minutes) and placed it first on the homepage slate; Ticket to Neverland leaves the slate and the other four picks keep their dates. Added Nexus's Prison Break — Part II (linked into the Nexus series after Part I), with PJ Ace's plate, Claude-skill coverage prompt and crew disclosures; TechTalkNavigator's Higgsfield Talent Contest short FRIENDLY FIRE; and two music videos, NoiraDEVIL's Midnight Heist and Higginswerx's November Treat. Victor Moreno's Hazama moves from festival screening to Watch now with the director's full Vimeo release and his new making-of. Malfoid's episode guide gains Parts 7 to 13. The Ark switches to Francesca Fini's current upload after the first was removed; A Million Malfoids falls back to Korgami AI's original X release after its YouTube upload disappeared. Added TechTalkNavi Studio's YouTube channel to the sweep registry.

## November 24, 2026 — Latest removed in favour of the Journal

Removed the Latest page (/whats-new/) and its navigation link; the Journal is now the single record of what joined the collection. The homepage Latest ticker stays and its label links to the Journal. /whats-new/ redirects permanently to /journal/ (`public/_redirects`), the header "Updated" pill links to the Journal, and the homepage "Just added" rail links to Films. Application change only; no content, dependency or deployment configuration changes.

## November 25, 2026 — The King's Wolf and two second episodes

Added Thousand Words FilmS's The King's Wolf, a 30-minute retelling of Marie de France's werewolf lay Bisclavret through a kennel girl at court. The Black Box gains Episode 2, The Favor, with Magnific's new credits (Iván Jiménez directing; John Olivos on original idea and art direction) and its Magnific Spaces / Seedance 2.5 Pro disclosure. SALT gains Episode 2, The Lift Home. The House of Amun now links Isaac Rodriguez's 1 hour 51 minute feature cut of Season One, and its homepage reason is updated accordingly. You're Too Young to Remember adds Direct the Machine's account of lip sync done inside the video generation. The dated journal links all five works and six artists. The homepage lineup and order are unchanged.

## November 25, 2026 — TEMPLES and the world of Nuremberg

At the editor's request, TUPACABRA's TEMPLES (2:51, first posted September 20 and reshared November 24) now has a section on the Nuremberg page and the TUPACABRA artist page as a world-building piece around the feature, not as a separate film. A dated journal note explains the addition. TUPACABRA moves from an X rotation group to the priority group, so the daily refresh reads his posts every day.

## November 26, 2026 — Out of Character, ONE LAST CALL and a story-led music video

Added two more Higgsfield Talent Contest shorts: Out of Character, a science-fiction comedy written and directed by new artist Avaren and produced by The Blue Horizon, and Allan Ripley's ONE LAST CALL, a 1990s-style anime crime drama with a role-by-role tool list. Added Kelly Boesch's Wouldn't It Be Something, her first story-led music video, with her Seedance disclosure. The dated journal links all three works and their artists. Out of Character now opens the homepage carousel; The House of Amun leaves the lineup after its seven-day turn. Avaren joins The Blue Horizon channel in the YouTube registry.

## November 26, 2026 — deep watch: CapCut CRE[AI]TE, AI FilmFest Serbia and long work in full

Added two festivals. CapCut CRE[AI]TE AI Festival (platform competition; first edition, June 10 to August 11, named international jury) with its ten cash awards, led by Marcelo Pinto Coelho's Grand Prix winner CLOSET (new film and artist) and Justinas Vosylius's They Came When We Left. AI FilmFest Serbia (Faculty of Contemporary Arts, Belgrade; six-member jury; results June 30, ceremony July 3) with its first and second places and two special mentions, led by Anton Dubrovin's The First Day (new film and artist). The YouTube upgrade batch moved 24 records to the makers' or official publishers' uploads: Daniił Vołkaŭ's 71-minute Wrong Planet (now Watch now), The Chronicles of Bone (all six prologues and seven chapters, including the new Chapter Seven), Morgue Cat Episode 1, SMOKE, Candela, Roots, The Tool, Boo Hag, The Toaster Rebellion, The Feeling Farm, P Doom, Omnia, On a le temps, Qu'est-ce qu'elle a que j'ai pas?, five anabology music videos and three Kelly Boesch music videos. JeffTriesThings' two untitled music videos are now Lately and Is That Too Much to Ask?, credited to Sadie, from his YouTube releases. The Chronicles of Bone and Nexus covers now use 1280 px release artwork. The YouTube registry adds JeffTriesThings, Marcelo Coelho and Anton Dubrovin. The dated journal links ten works, eight artists and both festivals. The homepage slate is unchanged.

## November 27, 2026 — Journey to the Center of the Earth and six contest shorts

Added eight films by catalogue artists, all with full YouTube releases and 1280 px release artwork. Thousand Words FilmS's 39-minute Journey to the Center of the Earth, a free Verne adaptation with a detailed director's note, now opens the homepage carousel. Higgsfield Talent Contest entries: Sasha Fevralskaya's The Last Warmth (joins the carousel in slot two), Shestak's contest satire And first place and $200,000 goes to…, Myrzakhan Zhumakhan's HOLD YOUR HORSES, Junho Her's WARM and Abhick Banerjee's My story has nothing. Also Production Pi's Hitchhiking and Ibraheem Diab's wordless clay-style Grey. The dated journal links all eight works and their artists. Hive leaves the slate after its seven-day turn, and The Clay Legion makes way for the same studio's new film.

## November 28, 2026 — The Dragon Midwife, The Fixer, Hold Still and two new episodes

Added three works by catalogue artists, all with full YouTube releases and 1280 px release artwork: Thousand Words FilmS's 36-minute folklore fable The Dragon Midwife, Nathaniel Chan's The Fixer from the PLAYGROUND Season 1 anthology (Storybook Studios, made on Cuelist), and antic's music video Hold Still, which credits Adam Eivy as director and counts 82 scenes and more than 1,200 takes. Added Bone China Episode 3 (Ambrosia) and The House of Amun Season 2 Episode 1 (The Widow of Egypt). Midnight Snack now plays from the filmmaker's YouTube upload. The dated journal links all five works and their artists. Hold Still now opens the homepage carousel; OTSUKAI leaves the slate. Nathaniel Chan's channel joins the YouTube registry.

## November 29, 2026 — Leave the Pup and the end of Prison Break

Added Thousand Words FilmS's 31-minute Leave the Pup, a Connemara drama from 1902 about a village asked to step back from a stranded seal pup, with no music score, from the studio's full YouTube release and 1280 px artwork. Added Nexus's Prison Break — Part III, which closes Episode 8, with the team's public performance cheat sheet for directing generated actors in Seedance on Dreamina; Parts I and II and the Nexus episode guide now link it. Malfoid's I Was Joking reaches Part 14. The dated journal links both new works and their artists. The homepage slate is unchanged: Hold Still leads for a second day.

## November 30, 2026 — HALF FRAME, LAST TAKE and The Obsidian Dragon

Added two TechTalkNavigator films from full YouTube releases with 1280 px artwork: HALF FRAME, the studio's twenty-minute long-film entry in the Robot Carnival AI Film Contest, and LAST TAKE, a 2:24 robot drama the studio lists as a jury special award winner at WFAIA 2026 in Tokyo. Added Thousand Words FilmS's 22-minute Bronze Age fantasy The Obsidian Dragon with its director's note. Obliteration now plays from Samyaza Speaks's own YouTube upload, with the X release kept in its sources. The dated journal links all four works and their artists. HALF FRAME now opens the homepage carousel; Good Boy Part II leaves the slate after its seven-day turn. The YouTube registry adds Samyaza and TechTalkNavigator's second channel.

## November 30, 2026 — deep watch: Artefact, WFAIA, eleven new works and 21 YouTube upgrades

Added two festivals. The Artefact AI Film Festival (Artefact with mk2, Paris; second-edition results from the mk2 press kit, third edition open until December 2) links The Cinema That Never Was (Grand Prix) and La Tisseuse d'Ombres. The WORLD Floyo.AI CREATIVE AWARDS (WFAIA 2026, Cloud Ace, Tokyo) confirms LAST TAKE's jury special award from the organiser's results and adds AICO's THE IRON NEST (new film and artist). Runway's record gains its 2027 edition (entries to April 5, 2027); AI for Good 2027 gains its judging and finalist-information steps. CapCut CRE[AI]TE's Creative Winner Anything You Want (Blue Foxes) and Student Vision Award winner ChildFree (Kate Polet) now have catalogue records, with Spotlight Selections THE STRAY FAM (Julius Cea) and A Damp Day (ALLisWELL Studio). Also added: Alex Duloz's series 1848 and his Kling Original My Favorite Night of the Year, Max Barskih's RESET, TechTalkNavigator's LAST WISH and Studio 141's THARĀ and UNBÜRNT (the Le Jardin du Jardinier record now notes the Studio 141 name). The YouTube upgrade batch moved 21 records to the makers' uploads: Odysseus: The Fall (free full film), Afahria Episodes 1 and 2, Candy, The Last Nursery of Elderwall: Origins (now Watch now), When Death Whispers Your Name, Dino Demolition Squad, The Rise of Zobo Zanzada, Grieving Freshies, The Toy Mender, six Extraltodeus and Quentin du PC music videos (Tu me calcules pas gains its published tool credits), Christmas With Myself, Before I Knew, Dream Tape, The App Says Wait, Fable and AERO. Fable, Tu me calcules pas and Papernaught now use 1280 px release artwork. The YouTube registry adds Quentin du PC, Julz Cea, WHO's Dreamscope, Polet Production and Panaviscope. The dated journal links fifteen works, twelve artists and four festivals. The homepage slate is unchanged.

## December 1, 2026 — the full Nexus Episode 8, MINE, EVEN, ÍCARO and two Julz shorts

Added Killing the Hive Queen, the whole Nexus Episode 8 (Prison Break) as one 17-minute 4K film on PJ Ace's YouTube channel, with the team's account of $35,000 in Seedance credits and its cost-saving workflow; the Nexus episode guide, Part III and the team's artist page link it. Added three new creators from full YouTube releases with 1280 px artwork: ROUNDY FILM's Korean military science-fiction short MINE, Park Chan-soo's chase thriller EVEN (with its tool list) and Adfusion Studio's documentary-form ÍCARO, made with Inti Sonqo. Added Julius Cea's Prompted Date (PixVerse) and To the Kid I Used to Be (ElevenCreative competition). Their channels join the YouTube registry. The dated journal links all six works and their five artists. Killing the Hive Queen now opens the homepage carousel; HALF FRAME, Hold Still, Journey to the Center of the Earth and The Last Warmth move right, and Out of Character leaves the slate.

## December 2, 2026 — The Arena Calf, Reign of Atlantis, Warcraft: Drums of War and MACHINE

Added four works by catalogue artists, all from full YouTube releases with 1280 px release artwork: Thousand Words FilmS's 28-minute fable The Arena Calf, about a keeper arrested after stealing medicine for her rhinoceros; Isaac Rodriguez's new series Reign of Atlantis (Episode 1, The Golden Age, 24 minutes); Avaren's unofficial Warcraft fan series Drums of War with The Blue Horizon (Episode 1, 14 minutes, and Episode 2, 31 minutes, made with Higgsfield); and ROUNDY FILM's July mecha short MACHINE, with English subtitles. Artist pages for all four makers are updated. The dated journal links the four works and their artists. Avaren's own channel joins the YouTube registry. The homepage slate is unchanged: Killing the Hive Queen leads for a second day.

## December 3, 2026 — OFF LEASH, JUNKYARD KING Chapter 4, AMBIANCE Episode 2 and four more

Added OFF LEASH, a 15-minute cyberpunk pilot by the Indonesian studio Karya Bang Jumawa (new artist) that PixVerse released as the US$100,000 PixLight 2026 Grand Prize winner; the makers' own YouTube upload is linked and their channel joins the YouTube registry. Added Henry Daubrez's JUNKYARD KING Chapter 4: The Watcher, Loïc Ramboanasolo's À vue d'œil, Kelly Boesch's The Keeper Of Lost Things and Astra Blue's You Hate That You Like It, all with 1280 px release artwork. AMBIANCE is now a series with Episode 2, Encore; SALT gains Episode 3, Sun Cream; Hold Still links antic's December 2 final cut; ATLAS — NEXT lists its complete-season video. Seven artist pages are updated, including the new studio. The dated journal links eight works and their eight artists. OFF LEASH now opens the homepage carousel; Killing the Hive Queen, HALF FRAME, Hold Still and Journey to the Center of the Earth move right, and The Last Warmth leaves the slate.

## December 3, 2026 — deep watch: HKUST, OMNI's first winners and The Arc in full

Added the HKUST AI Film Festival (Division of Arts and Machine Creativity, Hong Kong University of Science and Technology): 2025 laureates, the 2026 grand prize and fourteen honours with its judges, and the third edition, open until February 28, 2027. Two of its 2025 winners join the catalogue from official full releases with 1280 px artwork: Memory Maker (Nik Kleverov for Native Foreign, new artist) and Jeff Synthesized's Newton's Cradle. The OMNI record gains its first edition, 1.0 Iterations (November 6, 2025: The Cinema That Never Was won the Mirror Award, FRIENDS a Golden Cloud Award), and two open calls, OMNI TOKYO 2027 (deadline January 1) and OMNI: ERRATA (deadline January 4). The YouTube upgrade batch moved eleven records to the makers' or publishers' uploads: all five episodes of The Arc, The Field Agent, The Offsite, The Siesta Job (now Watch now), Squid Heist, The Fall, KARMA, Checkmate (now Watch now, with its tool credits), Luccia, Baby, You Flew and You’re Too Young to Remember. Luccia, Squid Heist, The Arc and Checkmate now use 1280 px release artwork. The YouTube registry adds ten channels. The dated journal links fifteen works, fourteen artists and two festivals. The homepage slate is unchanged.

## December 3, 2026 — The Replacement (Sara Aurorix × Claudia)

Added The Replacement, a 3:42 music video written, directed and edited by Jay Ashraf at Sara Aurorix Studio, in which the studio's AI pop star Sara Aurorix is replaced by anabology's Claudia (credited as an open-character tribute). The maker's own YouTube upload is linked, with its 1280 px release artwork; the credited tools are Suno, Nano Banana 2.1, MAGI-2, Kling 4.0 and OmniHuman v2. New artist page Sara Aurorix (alias Jay Ashraf), and the channel joins the YouTube registry. The dated journal links the work and its artist. The homepage slate is unchanged.

## December 4, 2026 — NOUKUI, Queender, Employee of the Year and three more

Added NOUKUI — Servants of Lord AI, an 8:12 cyber-Edo anime pilot by the Japanese creator AI様の下僕 (new artist, X profile verified from the channel), which PixVerse released as the US$50,000 PixLight 2026 Gold Award winner; the maker's own October 31 YouTube upload is linked with its full workflow, and the channel joins the YouTube registry. Added Magnific Studios' Queender (written and directed by Mario Alonso, full team credited), Tamara Llorens's Employee of the Year, Allan Ripley's two-minute ONE LAST CALL prequel MIDORIGAOKA and Sara Aurorix's Under New Management (Part 2 of four), all with 1280 px release artwork. SALT gains Episode 4, The Regatta; Gods Don't Give Gifts lists Trailer 2. The dated journal links all six works and their makers. NOUKUI leads the homepage; Journey to the Center of the Earth leaves the slate after seven days.

## December 4, 2026 — a new house voice for the catalogue

The catalogue now speaks in one voice: a programme note that introduces each film, maker and festival warmly and plainly, for people who follow AI films, people curious how they are made and visitors deciding whether to press play. Verdict headings ("Why this film matters", "Why follow this artist", "Why it matters") become neutral ones (About the film, How it was made, About the artist, About the festival), and copy that graded, lectured or belittled the work, along with verification notes in public prose, has been rewritten. The rules are in docs/content-refresh.md under "House voice: the programme note". The rewrite covers every film (474), artist (269), festival (23) and journal (100) page, the About page and the homepage reasons; facts, sources, credits and links are unchanged.

## December 5, 2026 — The Fen Dragon, Pinocchio #Verified, Age Of Wonder and Una Estrella Más

Added Thousand Words FilmS's 27-minute The Fen Dragon (released on YouTube as An Eel-Catcher Took In a Stolen Dragon. Three Giants Sat Down to Wait), The Blue Horizon's Pinocchio #Verified (co-directed by Alex Marco and Muscle Beach, full team credited, a PixVerse Originals film), Sho AI Studio's new series Age Of Wonder with Part 1, The Beginning (MiniMax H3 named), and Jun Pabon's Una Estrella Más (made with Higgsfield), all from the makers' own YouTube uploads with 1280 px release artwork. Malfoid gains I Was Joking Part 15; Gods Don't Give Gifts records the December 4–10 preview screenings with Q&As and the December 4 CBS News feature. Four artist pages are updated. The dated journal links six works and their six artists. The Fen Dragon leads the homepage; Hold Still leaves the slate after seven days.

## December 6, 2026 — The Way It Is Episodes 10 and 11; Do Not Wake Her Part 2 teaser

Added Episodes 10 (Unfinished Business, November 14, missed by earlier sweeps) and 11 (Between Love and Loyalty, December 6) to Urban Novel Studios' The Way It Is, with the tool list the studio published for the first time in Episode 11 (Seedance 2.0 on Higgsfield, Google Flow, ChatGPT, CapCut, Suno) and the West Haven Sessions soundtrack. Do Not Wake Her gains Danioros's December 4 Part 2 teaser. Journal: Back in West Haven. Homepage slate unchanged; The Fen Dragon stays in the lead for its second day.

## December 7, 2026 — Iterum Respirare Me, All You Do Is Take, Old Warrior Ride; Foka's Planet Episode 3

Added Nightway Fantasy's Iterum Respirare Me (the sequel to in Humilitate, Grok Imagine text-to-video), Higginswerx's fairytale music video All You Do Is Take (Brett and Cherie Higgins; Vivix W1.2, DaVinci Resolve) and Karya Bang Jumawa's two-minute PixVerse short Old Warrior Ride, all from the makers' own YouTube uploads with 1280 px release artwork. Foka's Planet gains Episode 3 (X release, 6:10, video poster at 1920 px). For The Record moves to its December 6 re-upload after the earlier link went offline; its artwork and Mirror9's are re-cropped from 4:3 letterboxed thumbnails. Four artist pages are updated. Journal: A long night and a glass coffin (five works, four artists). All You Do Is Take leads the homepage; HALF FRAME leaves the slate after seven days.

## December 7, 2026 — deep watch: Higgsfield Talent Contest winners and PixLight

Added two platform competitions with organiser-published results. The Higgsfield Talent Contest (November 12–26, results December 4) records all twenty awards with its rules, timeline and juror; seven winners join the catalogue from the makers' own YouTube uploads with 1280 px release artwork: ANTHROPY (Yaroslav Kashchieiev, first place), Locker (Akzhol, Audience Choice), DESERTA (Andrea Trias), The Shoulder's Story (A Pure Apple Studio), WHO AM I? (Anna Frolova), Hands Are Funny Little Things (Lindo Habie) and FLORES LA CANDELA (Tomás Peña, Muscle Beach), each with a new artist page. And first place and $200,000 goes to…, Out of Character and HOLD YOUR HORSES are linked as winners; the other ten link to their Higgsfield projects. PixLight (PixVerse) records its 2026 guide, jurors and the 23 Pilot Track awards, linking OFF LEASH and NOUKUI. The YouTube upgrade batch checked 25 records and moved two: Tales of Grimwicke Chapter I (Charlie Driscoll's channel, The Darkest Age) and Malfoid — Expecto Patronum (Aiden Guo's official upload). Omnia now uses the 1280 px YouTube release still. The YouTube registry adds nine channels. The dated journal links fourteen works, fourteen artists and two festivals. The homepage slate is unchanged.

## December 7, 2026 — AI for Good 2026 placings

The AI for Good Film Festival record now gives UTILITY's second place and HOMO SAPIENS FAMILY's third place, as ITU's July 9 results announcement states, instead of listing both as finalists. The festival page, and Yuichi Ono's and Vic Wanchana's artist pages, now say the same.

## December 8, 2026 — Show Me, The Leshy, Dave Clark's parents' love story, Happy Together

Added PJ Ace and Steven Quach's Show Me (Wan 4.0 on fal, released at the model's launch, with the release thread's five-step process and prompts), Thousand Words FilmS's 24-minute The Leshy (Polesia, 1848; folklore sources and director's note), Dave Clark's short about how his parents met in South Korea, made for his mother's 80th birthday, and Andrea Trias's seven-minute comedy Happy Together, all from the makers' own YouTube uploads with 1280 px release artwork. PJ Ace gets his own artist page, linked from Nexus, and his channel now maps to both. The Sorrowful Figure and Chumbo list Magnific's December 6 making-of. Journal: Death, a wood giant and a wedding photograph (four works, four artists). Show Me leads the homepage; Nexus: Killing the Hive Queen leaves the slate after seven days.

## December 9, 2026 — Between Six and Seven, The Miracle, I Left The Keys On The Table, HOLED Episode 7

Added Sam Wasserman with two films: Between Six and Seven, his December 8 cinéma vérité short with only diegetic sound (X premiere, 4:33, video-poster artwork), and The Miracle, made during the Flick Filmmaker Residency (YouTube, 10:12). NoiraDEVIL's I Left The Keys On The Table joins as a music video from its own YouTube upload. HOLED adds Episode 7, One Name Each, with its release artwork. The Sage now starts from the complete Episode 1, Homecoming, on Mike J Mitch's YouTube channel. Sam Wasserman's channel joins the YouTube registry. Journal: A sewing machine in the rain, a last race and a road out of town (five works, four artists). The homepage slate is unchanged.

## December 10, 2026 — The Frozen Fish, Molded by Time, That Green Is Always Greener, LIME

Added four short films from makers already in the collection, all from their own YouTube uploads with 1280 px release artwork: Allan Ripley's watercolour winter story The Frozen Fish (3:20, Happy Wan on Higgsfield), Julz's woodcraft love story Molded by Time (2:01, Higgsfield WCC#7), and two Higgsfield RUN:TIME Hackathon entries, Lindo Habie's That Green Is Always Greener and ROUNDY FILM's LIME (1:30 each; LIME's artwork cropped to the picture area). Journal: A frozen fish, a carved heart, a green patch and a puppy called Lime (four works, four artists). The Frozen Fish leads the homepage; Off Leash leaves the slate after seven days.

## December 10, 2026 — deep watch: five more Talent Contest winners, two PixLight pilots, five YouTube upgrades

Five more Higgsfield Talent Contest winners join the catalogue from the makers' own YouTube releases with 1280 px release artwork: Googly (Machina Machina, second place), You're Here - I'm Not (David Carvajal / AØRUM Creative Studio), Cardboard Kingdom (Swann + Yoann), Are You Okay, Sweetheart? (iss.prod) and Spare Change (Vumster), with four new artist pages; the festival page now links them. From PixLight, Yigang Wang's Silver Award pilot NPC (PixVerse's full release; cover is a credited 1280 px frame with the letterbox removed) and David Carvajal's Spotlight pilot The Outcasts' Corner join the catalogue and the festival page. davidacfilm is now credited as David Carvajal. The YouTube upgrade batch checked 26 records and moved five: The Trials (Wonder Studios), GIRLS / DEMONS (TAMBV), HUNGER (SSSACCCADE), Soulless (Yoav Yariv) and The Elevator (Marvin Curioso's final cut, now Watch now, with its tool list); GIRLS / DEMONS and HUNGER use 1280 px release artwork. Artefact's third-edition dates were rechecked. The YouTube registry adds nine channels. The dated journal links twelve works, eleven artists and two festivals. The homepage slate is unchanged.

## December 11, 2026 — Chronicles of Bone finale, Malfoid finale, Burning the Rebel Base, TIME FLIES, Old-Timer

The Chronicles of Bone adds Chapter Eight: Return to Neverland, the 30-minute season one finale, with its 1280 px release artwork as the series image. Malfoid adds the I Was Joking finale, Sorry, and the maker's free Everything Malfoid site. Nexus adds Burning the Rebel Base (Theo Dudley, 7:48 in 4K) as a new episode page, with PJ Ace's account of rendering empty Blender sets for Seedance. SALT adds Episode 5, Pretend. Foka's Planet Episode 3 moves from X to its YouTube release, Marco Polo. New films from artists already in the collection: sssacccade's two-minute one-shot TIME FLIES (directed by Daria Gnetova) and Leandro Mera's one-minute comedy Old-Timer. Journal: Two finales, a burning forest and a fly across sixty-six million years (seven works, seven artists). The Chronicles of Bone leads the homepage; NOUKUI leaves the slate after seven days.

## December 12, 2026 — BLACKOUT, Santa Zombie, two PixLight winners, EISENRITTER finale, Anunnaki Episode 4

Added Karya Bang Jumawa's BLACKOUT (2:25, built in code with GPT-6.3 Astra, Blender, Python and a Metal ray tracer), Production Pi's Santa Zombie (5:46) and the PixLight Spotlight winners BUNT CITY (dwlsdigital) and The Day The Aliens Came (Leijia Jiang), both from PixVerse's official full releases. dwlsdigital and Leijia Jiang get artist pages, and dwlsdigital's R.S.V.P. and everything has grown since you left join from the maker's channel. EISENRITTER becomes a series page with all eleven season one episodes. The First Anunnaki becomes the Anunnaki Movie Series with Episodes 1 to 4 (same address). Three music videos: Kelly Boesch's I Met A Strange Man In Paris, Sara Aurorix's Abliterated and NoiraDEVIL's Digital Dreams. The Sage Episodes 2 to 6 now play from Mike J Mitch's YouTube channel, and Episode 9, The Narrows, joins. All new artwork is 1280 px from the YouTube releases; BLACKOUT uses a frame without the thumbnail's lettering. The YouTube registry adds dwlsdigital. Journal: A hand in the dark, a zombie Santa and a city run by baseball (eleven works, nine artists). BLACKOUT leads the homepage; The Fen Dragon leaves the slate.

## December 12, 2026 — page check for scheduled runs

Added `pnpm check:pages`, which replaces the preview server in both scheduled tasks. The Claude app cannot approve starting a preview server in a scheduled run, so since November 20 runs had skipped the rendered-page check before publishing. The runbook now says what to do for each result, without waiting for an answer.

## December 13, 2026 — What Could Go Right, Sun-wook Moon, Before September Rain Forgets Us, Winter Solstice

Added anabology's What Could Go Right (5:15, a music video drawn by a 2D game engine, with its published production record), Daniił Vołkaŭ's new serial Before September Rain Forgets Us (Episode 1) and LedertsWorld Studios' 80-minute The Last Nursery of Elderwall: Winter Solstice. Sun-wook Moon gets an artist page with the PixLight Spotlight winner SIN-EATER, I'M EARTH and My Ant Merry. New shorts from artists already in the collection: Not Today, Monsters (David Carvajal), ITADAKIMASU (Julz), The Old Pond (TechTalkNavigator, X), Return to Santa (Jeff Synthesized, X) and Gingerbread is stealing Christmas? (Kate Polet). Born Too Soon (atomantic) joins the music videos, and Hold Still gains Adam Eivy's production essay. Black Wave joins as a two-part series, Earth Fall 2763 adds its Final Chapter and full cut, and The Chronicles of Bone notes season two for February 2027. The YouTube registry adds Sun-wook Moon's channel. Journal: A playable pop song, a shaman in trouble and a frog before the splash (fifteen works, eleven artists). What Could Go Right leads the homepage; All You Do Is Take leaves the slate.

## December 14, 2026 — STILL LIFE, three films by Tomás Peña, AMERICAN GOTHIC, Trade Secrets

Added Allan Ripley's STILL LIFE (1:35) and Tomás Peña's Natanara (1:30), Dead Last 3000 (1:30) and the earlier AZUL COBALTO (5:40, with its public Higgsfield project), Karya Bang Jumawa's AMERICAN GOTHIC (2:19, PixVerse) and Astra Blue's music video Trade Secrets (4:00). Cardboard Kingdom links its new director's cut with French subtitles. We Fight On! loses its Watch now status because its YouTube upload is gone. All new artwork is 1280 px from the YouTube releases; AMERICAN GOTHIC uses a frame without lettering, and Natanara and AZUL COBALTO have their black bars cropped. Journal: A boy turns green, a temple opens and a farmer holds his pose (seven works, five artists). The homepage slate is unchanged, led by What Could Go Right.

## December 14, 2026 (deep watch) — Magaluf winners and films from PixLight, OMNI, HKUST and Artefact

Recorded the twelve AI Movie Awards Magaluf 2026 winners, published by the organiser, and added 26 films and series, mostly festival winners with an official full release. AI Movie Awards: Hallow Metro, WCNSF, LEGEND, Leda & Swann, The Petrified Keel, The Daughter Who Saved De Gaulle, I DON'T LUV and Embryom Chronicles. PixLight: STANDING WAVES, DOOM2SCROLL, The Greatest Western Never Told and SKULLDUGGERY, with the award rows for SIN-EATER, BUNT CITY and The Day The Aliens Came now linked. OMNI 1.0: 1895, Mr. Garlic's Last Session, The Russian Sleep Experiment, Over the Arirang Hill You Go and Color of My Garden. HKUST 2026: The Tale of the Peony, Amore Vero and Where the Ink Stays. Artefact: ARROW, Hard Dayzzz, Le temps d'un souvenir and field notes. Also STRAY and The Death of Fear. Henry and The Walkers gain full YouTube releases, Kuvâ-yi Milliye moves from X to YouTube, and Where Knights Fall gains production notes. Eight older films have new stills from their official releases. The YouTube registry gains 21 channels. Journal: Monsters on the metro and a song six centuries old (30 works, 30 artists). The homepage slate is unchanged.

## December 14, 2026 — Boiling Point and Bahadır Karasu

Added Bahadır Karasu's 53-minute border thriller [Boiling Point](content/films/boiling-point.md) and a new [artist page](content/artists/bahadir-karasu.md). The page plays the official YouTube trailer and links to the full film on Cinematix (paid, with a free preview) and to BKFILM's making-of article, which is also the source of the 1280 px still and the production notes. The BK FILM channel joins the YouTube registry. The same maker's Alien fan film [First Contact Protocol](content/films/first-contact-protocol-bahadir-karasu.md) (14:44, YouTube) and vertical series [Recall](content/films/recall.md) (six episodes on Cinematix, the first three free) join too. Journal: Heat on the border, silence on LV-426 (three works, one artist). The homepage slate is unchanged.

## December 14, 2026 — Spongeworthy and HBO Max

Added Vikki Bardot's eight-minute short [Dreamt by Another](content/films/dreamt-by-another.md), with a 1280 px still from MUBI. [A Woman Asleep](content/films/a-woman-asleep.md) and [Post Truth](content/films/post-truth.md) record Variety's report that HBO Max took exclusive Turkish streaming rights to all three films; no streaming dates are announced. Post Truth also gains its 2026 awards, international releases and production account, and both artist pages now name their studio, Spongeworthy. All three pages play official YouTube trailers: A Woman Asleep and Dreamt by Another from Spongeworthy Studio, Post Truth from Başka Sinema. The Spongeworthy Studio channel joins the YouTube registry. Journal: Three Spongeworthy films head to HBO Max in Türkiye (three works, two artists). The homepage slate is unchanged.

## December 15, 2026 — Cyclone Idai, Seven Minutes Back, Shortcuts; The Finding and The Gift on YouTube

Added three shorts from artists already in the collection: Dj Marcelll's [Cyclone Idai](content/films/cyclone-idai.md) (1:30, made for the Higgsfield Runtime hackathon, with his account of the tools), Jodie Heenan's comedy [Seven Minutes Back](content/films/seven-minutes-back.md) (3:10, story by Magnific Creative Hub) and Yoav Yariv's [Shortcuts](content/films/shortcuts-yoav-yariv.md) (8:12, Higgsfield Talents). [The Finding](content/films/the-finding.md) and [The Gift](content/films/the-gift-junho-her.md) now play the full films from the AI Movie Awards YouTube channel, which posted its London 2026 winners; The Gift returns to Watch now. All new artwork is 1280 px from the YouTube releases. Journal: A kettle, a cyclone and a shortcut (five works, five artists). Cyclone Idai leads the homepage; Show Me leaves the slate after seven days.

## December 16, 2026 — Before the Show Episode 2, The Bridle, Zoomies, LEGEND: Part II

[Before the Show](content/films/before-the-show.md) gains Episode 2, *Six Whole Lines* (19:22, Magnific Originals), with its credits and tools. Added Thousand Words FilmS's Highland folklore film [The Bridle](content/films/the-bridle.md) (23:52), Ryan Patterson's sequel [LEGEND: Part II](content/films/legend-part-ii.md) (16:26, Queen One Studios) and [Zoomies](content/films/zoomies.md) (5:52), a PixVerse Original from Michael Heina's Space Urbex world, with a new [artist page](content/artists/michael-heina.md); his channel joins the YouTube registry. [Nuremberg](content/films/nuremberg.md) records TUPACABRA's statement that he made the trailer alone. All new artwork is 1280 px from the YouTube releases. Journal: Hugo's six lines and a water horse (five works, five artists). [TRADE SECRETS](content/films/trade-secrets.md) moves to Released: its YouTube upload is no longer available. Before the Show leads the homepage; The Frozen Fish leaves the slate after seven days.

## December 16, 2026 — CONTACT by Diffract Studio

Added Diffract Studio's cosmic horror short [CONTACT](content/films/contact-diffract-studio.md) (9:01, 4:3, made in under three weeks for Wonder Studios and OpenArt) with a new [artist page](content/artists/diffract-studio.md) for Michael Allingag's studio. The film page links the full walkthrough in Wonder's OpenArt short film masterclass and his behind-the-scenes clip on the Moon landing previs. His channel joins the YouTube registry. Artwork is the 1280 px YouTube release image. Journal: CONTACT: a Moon landing in 4:3 (one work, one artist). CONTACT leads the homepage; Chronicles of Bone leaves the slate after six days.

## December 16, 2026 — Bird of Garbage and Uchigatana by Öner S. Biberkökü

Added Öner S. Biberkökü with a new [artist page](content/artists/oner-s-biberkoku.md): his wildlife series [Bird of Garbage](content/films/bird-of-garbage.md), about a bowerbird in love with a bird-of-paradise (Episodes 1 and 2 on YouTube, 4:51 and 5:45; Episode 3 on X, 6:56; made with Happy Wan and fal), and his AI music video for Ezhel, Murda and Bugy's [Uchigatana](content/films/uchigatana-ezhel.md) (3:47, Ezhel's official channel, 2025). His channel joins the YouTube registry. Artwork: 1280 px YouTube release images; Episode 3 uses its 854 px X video poster. Pepper Root's launch film is a studio promo and stays out of the catalogue. Journal: A bowerbird in love (two works, one artist). Bird of Garbage leads the homepage; BLACKOUT leaves the slate after five days.

## December 17, 2026 — The Keepers of Odds and Ends, Nexus Episode 10, Bird of Garbage Episode 3 on YouTube

Added Henry Daubrez's animated fable [The Keepers of Odds and Ends](content/films/the-keepers-of-odds-and-ends.md) (9:24, ODD KID, made in ten days with early access to Meta's Muse Image 2 and Muse Video 2 and featured in Meta's launch), with the tool credits from the YouTube release and his making-of post; his [artist page](content/artists/henry-daubrez.md) gains a dated section. Added [Raised by Wolves](content/films/nexus-raised-by-wolves.md) (3:35), Nexus Episode 10, directed, animated and edited by Chris Capel, and listed it in the [Nexus](content/films/nexus.md) series. [Bird of Garbage](content/films/bird-of-garbage.md) Episode 3 now plays from Biberkökü's YouTube upload, with its 1280 px release artwork replacing the X video poster. All new artwork is 1280 px from the YouTube releases. Journal: A mole, a crow and a wolf (three works, three artists). The Keepers of Odds and Ends leads the homepage; What Could Go Right leaves the slate after four days.

## December 17, 2026 (deep watch) — Korea AI Content Awards and seven of its winners; Morek and Little Sun on YouTube

Listed the [Korea AI Content Awards](content/festivals/korea-ai-content-awards.md) (Gyeonggi Province, run by the Gyeonggi Content Agency), with its 2025 and 2026 awards as published on the agency's YouTube channel, each with a juror's programme note. Added seven 2026 winners and their makers: [Still Sending](content/films/still-sending.md) (Heerit), [The Rabbit Asks](content/films/the-rabbit-asks.md) (Kim Siwon), [The Olive Tree Below](content/films/the-olive-tree-below.md) (Park Hyosoon), [Once Upon a Time on the Dnieper River](content/films/once-upon-a-time-on-the-dnieper-river.md) (Wang Yi), [Chiptide](content/films/chiptide.md) (Emanuele Dainotti), [A Cat's Life](content/films/a-cats-life-chen-jinneng.md) (Chen Jinneng) and [Forty-Nine Days to Rebirth](content/films/forty-nine-days-to-rebirth.md) (An Hara); all play from the organiser's uploads. YouTube upgrade batch: 27 records checked; [Morek](content/films/morek.md) now plays from its makers' channel with full credits, and [Little Sun](content/films/little-sun-liz-chen.md) from the Silicon Valley AI Film Festival's channel; both gain 1280 px artwork. Artwork upgraded for [The Finding](content/films/the-finding.md) and [A Woman Asleep](content/films/a-woman-asleep.md). Six channels join the YouTube registry. Journal: A signal from Uranus (twelve works, twelve artists, one festival).

## December 18, 2026 — Astra Fleet and Killing Wonderland by Robert Trusardi

Added Robert Trusardi's space action series [Astra Fleet](content/films/astra-fleet.md): Episodes 1–4 (42 to 60 minutes each, August to December 2026) with the 20-minute prologue [They All Came After Her](content/films/they-all-came-after-her.md) as its own entry, all on the Astra Fleet YouTube channel. The production notes cover Seedance, the Astra virtual actor, and his account of making Episode 1 solo in under a month for $400 in subscriptions. Added his gothic fairy tale [Killing Wonderland](content/films/killing-wonderland.md) (Episodes 1–2 on YouTube; Episode 3 announced for December) and his [artist page](content/artists/robert-trusardi.md). All artwork is 1280 px from the YouTube releases. Three channels join the YouTube registry. Journal: Clones on a space ark (three works, one artist). Homepage unchanged.

## December 18, 2026 — SNIPERS, LIFE, The Crossing and new episodes

Added Joss Monzoni's 2D animated short [SNIPERS](content/films/snipers.md) (Meta Muse Video 2, X release; poster from the X video), Jenny Krakovsky's [LIFE](content/films/life-jenny-krakovsky.md), Giulio Fulchignoni's [The Crossing](content/films/the-crossing-giulio-fulchignoni.md) and Mike J Mitch's [Grandma Got Run Over by a Reindeer: The Movie](content/films/grandma-got-run-over-by-a-reindeer-the-movie.md), each with a dated note on the artist page. New episodes: [SALT](content/films/salt.md) Episode 6, Her Side, and [Before September Rain Forgets Us](content/films/before-september-rain-forgets-us.md) Episode 2, The Man from Brest. Merged a duplicated Gyeonggi Content Agency entry in the YouTube channel registry that stopped the sweep. Journal: Foxes in the snow and a film about life (six works, six artists). Homepage: LIFE leads; Cyclone Idai leaves the slate.

## December 18, 2026 — SNIPERS leads the homepage

[SNIPERS](content/films/snipers.md) by Joss Monzoni moves to the front of the homepage carousel at the editor's request; LIFE moves to slot two and Before the Show leaves the slate after three days. The slide plays the X release, as the film is not on YouTube yet.

## December 18, 2026 — a new trailer for Nuremberg 1561

[Nuremberg](content/films/nuremberg.md) now plays TUPACABRA's second official trailer, NUREMBERG 1561 (1:55, X, December 18, made with Venice), with its 1924 px video poster as the artwork; the first trailer and its YouTube upload stay in the sources. His [artist page](content/artists/tupacabra.md) gains a dated section and his YouTube channel, which joins the YouTube registry. Journal: A new trailer for Nuremberg 1561 (one work, one artist).

## December 18, 2026 — trailers list on film pages

Film records can now list their official trailers in a `trailers` field (newest first, each with its own link and credited artwork), shown as a Trailers list under the film's header; YouTube trailers play in the site's player and others open at their source. [Nuremberg](content/films/nuremberg.md) lists both TUPACABRA trailers: NUREMBERG 1561 (X, December 18) and the first official trailer (his YouTube upload, November 13), with its original artwork restored. The rule is documented under Watch links in docs/content-refresh.md.

## December 18, 2026 — search and analytics improvements

Every page now has a descriptive title (for example "1895 (2025) — AI short film by Hadrien Gautrot & Ilia Gerber"), a factual description and schema.org JSON-LD (src/lib/seo.ts): Movie, TVSeries, TVEpisode or MusicVideoObject for works, VideoObject where the full work plays on the page (upload times from the YouTube Data API in content/video-dates.json), Person or Organization for artists, BlogPosting for journal notes, WebSite on the homepage and breadcrumbs throughout. New browsing hubs at /films/format/… and /films/genre/… (src/lib/hubs.ts) give each format and genre group a crawlable page. They share the Films page's layout (src/components/FilmBrowser.astro): its genre chips and format menu are links to these pages and swap the list in place without a page load. The heading font is preloaded, with a size-matched fallback. The sitemap carries last-modified dates from Git history; the homepage and journal notes have share images; cards load 480 and 800 px WebP copies made at build time (scripts/responsive-images.mjs); the pages.dev hosts send noindex; deploys ping IndexNow. Analytics: visitors who chose Yes now also send `video_played` and `link_opened`, described in the Privacy Notice, and the dashboard gains play and link charts.

## December 19, 2026 — a door, a mouse and a mecha hunt

New: [The Man Who Carried a Door](content/films/the-man-who-carried-a-door.md), Kelly Boesch's fairy-tale music video (YouTube, December 18; her lyrics, Suno music), and [Today Is the Day](content/films/today-is-the-day.md), Abel Art's puppet comedy and the pilot of his Kids Tales anthology (YouTube, December 18). New episodes: [Age Of Wonder](content/films/age-of-wonder.md) Part 2, Trust Is Hard To Come, and [The Way It Is](content/films/the-way-it-is.md) Episode 12, Blurred Lines. [Return to Santa](content/films/return-to-santa.md) now plays from Jeff Synthesized's YouTube upload; the X release stays in the sources. Both artist pages gain dated sections. Journal: A door, a mouse and a mecha hunt (five works, five artists). Homepage slate unchanged.

## December 19, 2026 — automated visits left out of the dashboard

Since December 5 an undeclared automated browser has read newly linked journal, festival and film pages in bursts, mostly around 06:00 and 23:00 UTC. Cloudflare's security analytics show the bursts coming mostly from AS139341 (ACE) with one Chrome-on-Windows browser string. It never answers the banner, so PostHog keeps nothing about it but the page and time, and its visits inflated total and direct visits by about a third. The **Latent Matinee** dashboard's visit charts now leave out visits that match its pattern, and a new chart shows how many were left out each week (343 in the week of December 7, 250 so far in the week of December 14). Plays, links followed and carousel actions were never affected. The rule and its limits are in [docs/analytics.md](docs/analytics.md). A Yes answers per week chart now counts banner Yes clicks directly, because since December 4 the page where a visitor says Yes is counted as an anonymous visit and Yes visits understate the answers (26–36 a week in November, 54–57 in December so far).

## December 20, 2026 — a dark wizard, a green dog and a last match

New: [Mirage](content/films/mirage.md), PJ Ace's Malfoid love story directed by Evan Zissimopulos (YouTube 4K, December 19; Seedance 2.6 on Higgsfield, prompts published); [CAMP 13](content/films/camp-13.md), a UPT HOUSE drama with Ibraheem Diab as executive director (YouTube, December 19); [The Third Bark](content/films/the-third-bark.md), Thousand Words FilmS's Isle of Skye folk tale (YouTube, December 19); and [THE LAST MATCH](content/films/the-last-match.md), Julz Cea's 80-second 2D comedy for Higgsfield's RUN:TIME Sakuga contest (YouTube, December 19). The four artist pages gain dated sections. Journal: A dark wizard, a green dog and a last match (four works, four artists). Homepage: Mirage joins and leads after SNIPERS's two days in front; CONTACT leaves the slate.

## December 21, 2026 — a horse, a valley and a circus

New films: [The Word for Horse](content/films/the-word-for-horse.md) (Anton Dubrovin), [HOME](content/films/home-karya-bang-jumawa.md) (Karya Bang Jumawa), [HERO RETURNS](content/films/hero-returns.md) (Nyko Oliver / Agency Indigo), [HOW ARE YOU?](content/films/how-are-you-sssacccade.md) (sssacccade) and [ONE MORE TURN](content/films/one-more-turn-jun-pabon.md) (Jun Pabon). New music videos: [The Silk Star](content/films/the-silk-star.md) (antic), [Ten Thousand Swords](content/films/ten-thousand-swords.md) (NoiraDEVIL, song by Skyepilled) and [Now What?](content/films/now-what-claudia.md) (Direct the Machine). All play from the makers' own YouTube uploads. [Malfoid](content/films/malfoid-i-wasnt-joking.md) gains the 48-minute Long Cut of I Was Joking, [SIMUL/ACTION #1](content/films/simul-action-1.md) Francesca Fini's behind-the-scenes account, and [Gods Don't Give Gifts](content/films/gods-dont-give-gifts.md) its December 20 Seoul screening. Ten artist pages gain dated sections. Journal: A horse, a valley and a circus (ten works, ten artists). The Word for Horse leads the homepage; Bird of Garbage leaves the slate.

## December 21, 2026 (deep watch) — I'Mpossible and Silicon Valley AI Film Festival, with ten of their films

Listed the [I'Mpossible Film Festival](content/festivals/impossible-film-festival.md) (Nima Media, London; first awards December 12) and the [Silicon Valley AI Film Festival](content/festivals/silicon-valley-ai-film-festival.md) (Star Alliance Culture; first edition January 2026, then Boston, Los Angeles and New York, with a global final on January 9–10, 2027). Added ten films and nine artist pages: [Labalab](content/films/labalab.md) (Alireza Dabbagh and Mohammad Ali Zare Sharifi), [Performance Art](content/films/performance-art-alex-demilo.md) (Alex Demilo), [Incubus](content/films/incubus-julien-prevost.md) (Julien Prevost), [The Beacon](content/films/the-beacon-alexander-erokhin.md) and [Together](content/films/together-alexander-erokhin.md) (Alexander Erokhin), [Umbarkhind](content/films/umbarkhind.md) (Anupam Mitra), [Kafka's Metamorphosis](content/films/kafkas-metamorphosis.md) (Kyle McCabe), [The Yield](content/films/the-yield.md) (Johnny Fine), [The Fungal Realm](content/films/the-fungal-realm.md) (Hui Chuan Chang) and [White Night Lake](content/films/white-night-lake.md) (Wenqing Shangguan). Eight play in full on YouTube; Labalab and Incubus are festival screenings. [Post Truth](content/films/post-truth.md) has a 1280 px trailer still in place of the poster. The YouTube upgrade batch checked 28 records and found no new full releases. Journal: A captain, a beacon and a fridge in space (twelve works, eleven artists, two festivals).

## December 22, 2026 — a wedding procession, a doo-wop lamb and a closed fist

New films: [Kesar](content/films/kesar.md) (Karan Malhotra, produced by Studio Blo and commissioned by Artlist), [Behold the Christ](content/films/behold-the-christ.md) and [Christmas Plans](content/films/christmas-plans.md) (Josh Daws / Reprise Pictures), [FRIEND OR FOE](content/films/friend-or-foe.md) (TechTalkNavigator), [TADAIMA](content/films/tadaima.md) and [THE LAST SPRING](content/films/the-last-spring.md) (Julz Cea with MindblownAI), [MOVE ON](content/films/move-on-dwlsdigital.md) (dwlsdigital) and [MEMO MACHINE](content/films/memo-machine.md) (Johnny Fine). New series: Josh Daws's [The Continuing Adventures of Mary Sue](content/films/the-continuing-adventures-of-mary-sue.md), Episodes 1–5, with its making-of videos. New music video: [All I Want for Christmas Is Compute](content/films/all-i-want-for-christmas-is-compute.md) (Astra Blue). [The Ark](content/films/the-ark-francesca-fini.md) moves to Francesca Fini's new YouTube upload after the November one was removed, and [Zoomies](content/films/zoomies.md) gains PixVerse's making-of. New artist pages: [Karan Malhotra](content/artists/karan-malhotra.md) and [Josh Daws](content/artists/josh-daws.md); seven others are updated. Josh Daws's channel joins the YouTube registry. Journal: A wedding procession, a doo-wop lamb and a closed fist (twelve works, nine artists). Kesar leads the homepage; The Keepers of Odds and Ends leaves the slate.

## December 23, 2026 — a sunny getaway, a hungry beagle and a red balloon

New artist: [Jordan Daniel Chesney](content/artists/jordan-daniel-chesney.md), with [Pinch](content/films/pinch.md) (Vimeo, produced by CapCut), [Salty](content/films/salty.md), [The Alliance](content/films/the-alliance.md) and [91](content/films/91-jordan-daniel-chesney.md). New films: [BEAGLE PROBLEMS](content/films/beagle-problems.md) (Julz Cea), [STRING](content/films/string-karya-bang-jumawa.md) (Karya Bang Jumawa), and [Bad Odds](content/films/bad-odds.md) and [Invented Brands](content/films/invented-brands.md) (Daniił Vołkaŭ). New series: [Pneumatic](content/films/pneumatic.md) (Christopher Fryant), Episode 1. New music video: [Spin the Wheel](content/films/spin-the-wheel-noiradevil.md) (NoiraDEVIL). [Bird of Garbage](content/films/bird-of-garbage.md) gains Episode 4. Chesney’s channel joins the YouTube registry. Journal: A sunny getaway, a hungry beagle and a red balloon (eleven works, seven artists). BEAGLE PROBLEMS leads the homepage and Pinch joins the slate; SNIPERS and LIFE leave it.

## December 24, 2026 — a hard question, a piano next door and a last episode

New music video: [WHITE LIE](content/films/white-lie.md), the twelfth Claudia film, directed by anabology and drawn in Blender from code by Claude Opus 5.6. New series: [TOMORROW NEVER KNOWS](content/films/tomorrow-never-knows.md) (Peter Tei-Hyoguchi), all 26 episodes with the finale released this morning, and [Champions’ Christmas](content/films/champions-christmas.md) (Kate Polet), Episodes 1–2. New films: [NOISY NIGHT](content/films/noisy-night.md) (Rodrigo Orozco, produced by MATRIARCH for PixVerse Originals), [FIRST SEA](content/films/first-sea.md) (OVIS AI), [The Hay Keeper](content/films/the-hay-keeper.md) (Thousand Words FilmS), [THE LONG WAY HOME](content/films/the-long-way-home-danioros.md) (Danioros, on X), [OKOSUNA](content/films/okosuna.md) (Jun Pabon), [BLOOD DEBT](content/films/blood-debt-jsfilmz.md) (JSFILMZ) and [A Little Miracle on Christmas Eve](content/films/a-little-miracle-on-christmas-eve.md) (A Pure Apple Studio). [AMBIANCE](content/films/ambiance.md) gains Episode 3. New artist pages: [Peter Tei-Hyoguchi](content/artists/peter-tei-hyoguchi.md) and [Rodrigo Orozco](content/artists/rodrigo-orozco.md); ten others are updated. Journal: A hard question, a piano next door and a last episode (eleven works, twelve artists). WHITE LIE leads the homepage; Mirage leaves the slate.

## December 24, 2026 (deep watch) — COLOTEK, the AI Film Award and two African festivals, with twenty of their films and makers' works

Listed [COLOTEK](content/festivals/colotek.md) (Nippon Columbia Group; February music-video and July anime contests), the [1 Billion Followers Summit AI Film Award](content/festivals/ai-film-award.md) (2026 winner and finalists; 2027 winner due January 10), the [Naija AI Film Festival](content/festivals/naija-ai-film-festival.md) (Lagos; 2025 and 2026 awards) and the [African AI Film Festival](content/festivals/african-ai-film-festival.md) (Los Angeles and Kampala; first edition). Added all ten COLOTEK anime finalists, led by [GENETOPIA](content/films/genetopia.md), and the February winner [巡流](content/films/junryu.md); [ARK∀IVE](content/films/arkaive.md) (Keigo Matsumaru); [Lily](content/films/lily-zoubeir-jlassi.md), [A Breath Apart](content/films/a-breath-apart.md) and [BOUSSADIA](content/films/boussadia.md) (Zoubeir Jlassi); [Portrait No. 72](content/films/portrait-no-72.md); [Follow Me To Paris](content/films/follow-me-to-paris.md) and [Palm Pets](content/films/palm-pets.md) (K.A. Betancourt); [The Auction](content/films/the-auction-fabio-landi.md) (Fabio Landi); and the series [IDIA: The Blood of the Queen](content/films/the-blood-of-the-queen.md) (Natsu Studios). [Lullaby](content/films/lullaby-keigo-matsumaru.md), [kusarabi](content/films/kusarabi.md) and [Passport Rush](content/films/passport-rush.md) moved to official YouTube uploads. Larger artwork for Immune Prime, The Morisca and The Coat. Ten channels join the YouTube registry. Homepage slate unchanged. Journal: Tired bowling pins and a doll called Lily.

## December 25, 2026 — a greedy king, a dog called Namu and too many Santas

New films: [The Veil King](content/films/the-veil-king.md) and [MAINTENANCE](content/films/maintenance-the-dor-brothers.md) (The Dor Brothers), [HOW MUCH](content/films/how-much-sun-wook-moon.md) (Sun-wook Moon), [THE SPIDER](content/films/the-spider-dejawa.md) (Dejawa), [TSUYA](content/films/tsuya.md) (Allan Ripley), the three MASSIVE Studios specials on Roku, [Up on the Housetop](content/films/up-on-the-housetop-massive-studios.md), [Feliz Navidad](content/films/feliz-navidad-massive-studios.md) and [Deck the Halls](content/films/deck-the-halls-massive-studios.md), the Nexus special [MERY KRISMUS](content/films/nexus-mery-krismus.md), [Two Santas](content/films/two-santas.md) (AIST), and [THE ALL MIGHTY AND TERRIBLE](content/films/the-all-mighty-and-terrible.md) and [EPICS](content/films/epics-daniil-volkau.md) (Daniił Vołkaŭ). New music videos: [The Lights We Carry](content/films/the-lights-we-carry.md) (DotPockett) and [AI agents at OpenAI got married](content/films/ai-agents-got-married.md) (javiexmachina). New series: [Bob Pushes Buttons](content/films/bob-pushes-buttons.md) (K.A. Betancourt), pilot. [Malfoid](content/films/malfoid-i-wasnt-joking.md) gains Merry Christmas; [REVIVER](content/films/reviver-aleksey-dor.md) moves to its full YouTube release with artwork; Gods Don’t Give Gifts has its worldwide cinema date confirmed; the Nexus team page gains PJ Ace’s account of the year. New artist pages: [The Dor Brothers](content/artists/the-dor-brothers.md) and [MASSIVE Studios](content/artists/massive-studios.md). Journal: A greedy king, a dog called Namu and too many Santas. The Veil King leads the homepage; The Word for Horse leaves the slate.

## December 26, 2026 — an orange hat in Beijing

New film: [Tiantongyuan (天通苑)](content/films/tiantongyuan.md), a three-minute animation about one working day in Beijing, by [Frankie_Film](content/artists/frankie-film.md), a new artist record. The maker's name comes from the Bilibili mark in circulating copies. Journal: [An orange hat in Beijing](content/updates/2026-12-26-an-orange-hat-in-beijing.md).

### Also December 26 — the Gospels as a three-hour anime

New film: [The Bible](content/films/the-bible-ember.md), a 3:10:57 anime of the life of Jesus in Japanese with English subtitles, by [Ember](content/artists/ember.md), a new artist record. It plays from Ember's own YouTube upload. Journal: [The Gospels as a three-hour anime](content/updates/2026-12-26-the-gospels-as-a-three-hour-anime.md).

### Also December 26 — a machine that keeps rebuilding itself

New films: [Mechanical Evolution](content/films/mechanical-evolution.md) (Pradeep Kapoor, made entirely from code), [Dante's Inferno](content/films/dantes-inferno-epic-ai-films.md) and the eight-episode saga [Age of Kingdoms](content/films/age-of-kingdoms.md) (Epic AI Films), [Night Shift](content/films/night-shift-mike-staniforth.md) Episodes 1–2 (Mike Staniforth), [BOXING DAY](content/films/boxing-day-the-ding.md) (The DING), [UNHOLY NIGHT](content/films/unholy-night-jsfilmz.md) (JSFILMZ) and [UPGRADE](content/films/upgrade-benhamin.md) (Benhamin). New music video: [Synchronicity](content/films/synchronicity-kelly-boesch.md) (Kelly Boesch). New artists: [Pradeep Kapoor](content/artists/pradeep-kapoor.md), [Epic AI Films](content/artists/epic-ai-films.md) and [Mike Staniforth](content/artists/mike-staniforth.md). [TOMORROW NEVER KNOWS](content/films/tomorrow-never-knows.md) gains its 28-minute pilot. [Two Santas](content/films/two-santas.md) is no longer public on YouTube and is now listed as Released. The homepage opens with Mechanical Evolution; Kesar left the lineup. Journal: [A machine that keeps rebuilding itself](content/updates/2026-12-26-a-machine-that-keeps-rebuilding-itself.md).

## December 27, 2026 — 472 tries at a left turn

New films: [DETOUR](content/films/detour-aist.md) (AIST, with its production journal and making-of), [Wrath (怒)](content/films/wrath-ember.md) (Ember's anime of the Iliad), [DOPA!](content/films/dopa-ico.md) and [WINGLESS](content/films/wingless-ico.md) (ICO), [死神のピクニック](content/films/shinigami-no-picnic.md) (NOBU), [MADAM P!NK](content/films/madam-pink.md) and [WELCOME TO EDEN](content/films/welcome-to-eden.md) (Junie Lau), [The Kelp Giants](content/films/the-kelp-giants.md) (Thousand Words FilmS), [The Lord of Souls](content/films/the-lord-of-souls.md) (Epic AI Films), [QUEEN 1](content/films/queen-1.md) (Ryan Patterson), [LO IMPORTANTE](content/films/lo-importante.md) (Jun Pabón) and [UNCREDITED](content/films/uncredited.md) (Julz Cea). New music video: [The Space Beside Me](content/films/the-space-beside-me.md) (DotPockett). New artist: [NOBU](content/artists/nobu.md). [SNIPERS](content/films/snipers.md) now plays from YouTube, [Two Santas](content/films/two-santas.md) is watchable again, the [TOMORROW NEVER KNOWS](content/films/tomorrow-never-knows.md) pilot moved to its new upload, [The Bible](content/films/the-bible-ember.md) links its English version, and [PRAY TO GACHA](content/films/pray-to-gacha.md) gains a trailer and a spring 2027 date. The homepage opens with DETOUR; Pinch left the lineup. Journal: [472 tries at a left turn](content/updates/2026-12-27-a-left-turn-in-tokyo.md).

### Also December 27 — Guides

New section: [Guides](content/guides/), with five guides: [New to AI films? Start with an hour](content/guides/start-here.md), [AI feature films you can watch now](content/guides/feature-films.md), [Festival winners you can watch](content/guides/festival-winners.md), [AI films in cinemas and on the way](content/guides/coming-soon.md) and [What AI films cost to make](content/guides/what-ai-films-cost.md). Film pages link to the guides they appear in. The refresh rules are in [content-refresh.md](docs/content-refresh.md), "Guides". [Raphael](content/films/raphael-mateo-ai-studio.md) is now in theaters, with its opening on November 25 and its reported budget. [Where the Robots Grow](content/films/where-the-robots-grow.md) gains its running time and synopsis, and [Dreams of Violets](content/films/dreams-of-violets.md) links to its own free viewing page.

### Also December 27 — Sharing

Film, artist and guide pages have a Share button that opens the device's share sheet or copies the page's address. The Films, Artists, Festivals and Journal pages now carry a share picture, taken from a film in each list with wide artwork, and every page allows large image previews in search results. The build fails if a list page loses its share picture. Shared links end in `?utm_source=share`. The PostHog dashboard counts shares by visitors who chose Yes, and visits that arrive through shared links.

## December 28, 2026 — Who made you?

New films: [Created](content/films/created-the-shortflix.md) and [The Top](content/films/the-top-the-shortflix.md) (Saad Anwer / The ShortFlix), [THE COST](content/films/the-cost-mohammed-solan.md) and [KNOCK KNOCK KNOCK](content/films/knock-knock-knock-mohammed-solan.md) (Mohammed H. Solan), [CATACOMBES](content/films/catacombes.md) (Kévin Mendiboure), [KATA – ORIGAM-ME!](content/films/kata-the-ding.md) (The DING), [LIMEN](content/films/limen-dwlsdigital.md) (dwlsdigital), [The Night Mountain](content/films/the-night-mountain.md) (Thousand Words FilmS), [Dear “Stranger”](content/films/dear-stranger-junie-lau.md), [One Blink](content/films/one-blink.md) and [Infinite Frames](content/films/infinite-frames.md) (Junie Lau), [Hercules & Deia](content/films/hercules-and-deia.md) (AIST), [White Knight](content/films/white-knight-tamara-llorens.md) (Tamara Llorens and Miguel Picazo) and [Santa, That Won’t Fit!](content/films/santa-that-wont-fit.md) (OVIS AI). New music video: [Коя е лоша? (I Am!)](content/films/i-am-noiradevil.md) (NoiraDEVIL). New artists: [Saad Anwer](content/artists/saad-anwer.md), [Mohammed H. Solan](content/artists/mohammed-solan.md) and [Kévin Mendiboure](content/artists/kevin-mendiboure.md). New episodes: [Space Pirates](content/films/space-pirates.md) Episode 9, [Champions’ Christmas](content/films/champions-christmas.md) Episode 3, [Black Wave](content/films/black-wave.md) Part 3 and [SALT](content/films/salt.md) Episode 7. [THE SPIDER](content/films/the-spider-dejawa.md) moved to its new upload, [CONTACT](content/films/contact-diffract-studio.md) gains a second behind-the-scenes clip, [ARTIFICIAL](content/films/artificial-aist.md) lists its tools, and the cost guide adds Created. The homepage opens with Created; BEAGLE PROBLEMS left the lineup. Journal: [Who made you?](content/updates/2026-12-28-who-made-you.md).

### Also December 28 — The office where your questions go

New festival: [We Are Human Festival](content/festivals/we-are-human-festival.md) (Paris), with its 2026 awards. The [Silicon Valley AI Film Festival](content/festivals/silicon-valley-ai-film-festival.md) gains its Seoul 2026 edition, and [AI Film Festival Japan](content/festivals/ai-film-festival-japan.md) the 2025 Best AI Critic Award. New films, each with a new artist record: [Query](content/films/query-brent-bonacorso.md) (Brent Bonacorso), [Assistant](content/films/assistant-daria-krivtsov.md) (Daria Krivtsov), [And Where Are We Going?](content/films/and-where-are-we-going.md) (Adrian Brück), [Year of the Donkey](content/films/year-of-the-donkey.md) (Bakytbek Asylbek uulu), [Neon Elegy](content/films/neon-elegy.md) (Magenta Rúne), [Taashi](content/films/taashi.md) (Ashish Saxena), [Flown](content/films/flown-xjk.md) (Jinku Zhang), [Dear Santa](content/films/dear-santa-junghun-byun.md) (Junghun Byun), [ZERO](content/films/zero-oh-dongha.md) (Oh Dongha), [Brine](content/films/brine-matteo-bernardini.md) (Matteo Bernardini) and [The Song of Drifters](content/films/the-song-of-drifters.md) (Xindi Zhang). Larger artwork for Strings, Dreams of Violets and Sanxingdui: Future Past; Query joins the festival winners guide; nine channels join the YouTube registry. Journal: [The office where your questions go](content/updates/2026-12-28-where-your-questions-go.md).

## December 29, 2026 — A fish stays home

New films: [Ypres, 22 April 1915](content/films/ypres-22-april-1915.md) (Benjamin Munoz Alonso), [THE CRACK](content/films/the-crack-ember.md) (Ember, feature), [Dear Upstairs Neighbors](content/films/dear-upstairs-neighbors.md) (Connie Qin He / Google DeepMind, trailer only), [The Monsoon Dragon](content/films/the-monsoon-dragon.md) (Thousand Words FilmS), [Aria: Memories of a Distant Present](content/films/aria-memories-of-a-distant-present.md) (Mingdi Li), [Pyaar Ya Paisa](content/films/pyaar-ya-paisa.md) and [Maa Aayegi (माँ आएगी)](content/films/maa-aayegi.md) (Saad Anwer), [ONE SLASH OF FIRE AND ICE (炎氷一閃)](content/films/one-slash-of-fire-and-ice.md) (Julz), [Final Boss](content/films/final-boss-slophouse.md) (Slophouse) and [STILL CHRISTMAS](content/films/still-christmas.md) (Roy Oh). New series: [WRECK QUEST](content/films/wreck-quest.md) (Leandro Mera), in two parts. New music videos: [Be Unreasonably Ambitious](content/films/be-unreasonably-ambitious.md) (Adam Eivy), [Say It To My Face](content/films/say-it-to-my-face.md) (NoiraDEVIL) and [Did Santa Miss You Too?](content/films/did-santa-miss-you-too.md) (Funny Story Musicals). New artists: [Benjamin Munoz Alonso](content/artists/benjamin-munoz-alonso.md), [Connie Qin He](content/artists/connie-qin-he.md) and [Mingdi Li](content/artists/mingdi-li.md). [Bob Pushes Buttons](content/films/bob-pushes-buttons.md) gains Episode 2; [Night Shift](content/films/night-shift-mike-staniforth.md) and [THE LONG WAY HOME](content/films/the-long-way-home-danioros.md) gain production notes. THE CRACK joins the feature and cost guides. The homepage opens with Be Unreasonably Ambitious; WHITE LIE left the lineup. Journal: [A fish stays home](content/updates/2026-12-29-a-fish-stays-home.md).

## December 30, 2026 — All the way down

New features: [Dante’s Divine Comedy — HELL](content/films/dantes-divine-comedy-hell.md) (makevoid), [Beowulf](content/films/beowulf-higgsfield.md) (Higgsfield, X only) and [Dark Wave](content/films/dark-wave-domain-filmes.md) (Domain Filmes A.I). New films: [LATENT](content/films/latent-allan-ripley.md) (Allan Ripley), [HELL’S APARTMENT](content/films/hells-apartment.md) (Leandro Mera), [JACKPOT](content/films/jackpot-dair-karakeev.md) (Dair Karakeev), [GINGER 2077](content/films/ginger-2077.md) (Johnny Fine), and [Operation Amsterdam](content/films/operation-amsterdam.md), [The Magic in All of Us](content/films/the-magic-in-all-of-us.md) and [A Homage to Alfred Eisenstaedt](content/films/homage-to-alfred-eisenstaedt.md) (Wytse Koetse). New music videos: [Keep the Flame](content/films/keep-the-flame-donney-cain.md) (Wytse Koetse) and [ATASHI](content/films/atashi-makevoid.md) (makevoid). New artists: [makevoid](content/artists/makevoid.md) and [Wytse Koetse](content/artists/wytse-koetse.md). New episodes: [Bone China](content/films/bone-china.md) 4, [The Black Box](content/films/the-black-box.md) 3, [Bird of Garbage](content/films/bird-of-garbage.md) 5 and an anime special for [Good Boy Part II](content/films/good-boy-part-ii.md). [Fukushima](content/films/fukushima.md) gains a full production account. [ANTHROPY](content/films/anthropy.md) and [I DON’T LUV](content/films/i-dont-luv.md) have working watch links again. The three features join the feature guide, and HELL joins the cost guide. The homepage opens with LATENT; The Veil King left the lineup. Journal: [All the way down](content/updates/2026-12-30-all-the-way-down.md).

## December 31, 2026 — A bear, a bicycle and the old year

New films: [BIKE](content/films/bike-didi-ok.md) (DiDi_OK), [The Year That Wore My Face](content/films/the-year-that-wore-my-face.md) (Lindo Habie), [365 Days: Let’s Not Forget to Live](content/films/365-days-jun-pabon.md) (Jun Pabon), [FIRST CONTACT](content/films/first-contact-tupacabra.md) (TUPACABRA), and [Writ in Water](content/films/writ-in-water.md), [The Phantom Poison](content/films/the-phantom-poison.md) and [Not Too Young](content/films/not-too-young.md) (James Drake Media). New series: [My Toxic Boss Is A Fox?](content/films/my-toxic-boss-is-a-fox.md) (Production Pi), Episodes 1–7, with the studio's production notes, and [The Impossible Archive](content/films/the-impossible-archive.md) (James Drake Media), Episodes 1–4. New music videos: [The Candy Tax](content/films/the-candy-tax.md) (Loïc Ramboanasolo) and [Every Little Second](content/films/every-little-second.md) (Kelly Boesch). New artist: [James Drake Media](content/artists/james-drake-media.md). [Malfoid](content/films/malfoid-i-wasnt-joking.md) gains Something Serious; [HELL](content/films/dantes-divine-comedy-hell.md) has an English dub, [PRAY TO GACHA](content/films/pray-to-gacha.md) a trailer with English subtitles and [À vue d'œil](content/films/a-vue-doeil.md) a making-of that names its tools. The homepage opens with BIKE; Mechanical Evolution leaves the slate. Journal: [A bear, a bicycle and the old year](content/updates/2026-12-31-a-bear-a-bicycle-and-the-old-year.md).

### Also December 31 — Whose drawing is it?

Deep watch. New festival record: [International AI Creator Award](content/festivals/international-ai-creator-award.md) (AICU, Japan; 2026 results and 2027 dates). The [Silicon Valley AI Film Festival](content/festivals/silicon-valley-ai-film-festival.md) gains its London (11 award rows) and Paris (8 rows) editions, and the [Korea AI Content Awards](content/festivals/korea-ai-content-awards.md) their 2026 mid-length winner.

New films: [TEGAKI](content/films/tegaki.md) (Sho Akiyama), [Danse Macabre](content/films/danse-macabre-hisko-hulsing.md) (Hisko Hulsing; trailer), [DAY 1000 — Hong Kong 2035](content/films/day-1000-hong-kong-2035.md) (Amy Tam), [Kowloon Zero City](content/films/kowloon-zero-city.md) (Simon Wong), [Warranty Void](content/films/warranty-void.md) (Jinghai Tang), [Al!CE](content/films/al-ice-mimagie.md) (Miguel Ivanov), [Livia](content/films/livia-julia-mariasova.md) (Julia Mariasova), [The Messenger](content/films/the-messenger-donghwa-park.md) (Donghwa Park), [God and AGI Walk Into A Bar](content/films/god-and-agi-walk-into-a-bar.md) and [Ascension](content/films/ascension-the-red-shift-scrolls.md) (The Red Shift Scrolls), [WOODNUTS](content/films/woodnuts.md) (Zack London), [OG Prime](content/films/og-prime.md) (S.A.V), [Homeward](content/films/homeward-nav-lotay.md) (Nav Lotay), [AI MAN](content/films/ai-man-heydin.md) (Heydin) and [PRIMAL](content/films/primal-ebuka-azunna.md) (Ebuka Azunna). New series: [Nate Locke](content/films/nate-locke.md) (Nav Lotay), pilot. New music videos: [False Heaven](content/films/false-heaven-slikt.md) (ryft), [CALL MY NUMBER](content/films/call-my-number-produce9.md) (Derek Kim) and [Poppin' FAN Shooter](content/films/poppin-fan-shooter.md) (Ushizaru). Fifteen new artist pages and fourteen new YouTube channels in the registry.

Watch links moved from X to YouTube: An Honest Day's Work, Pursue Your Passions and AI Psychosis. TEGAKI joins the festival winners guide.

## January 1, 2027 — Three hundred and ninety-eight notes

New artist: [Shakhnazar Borboev](content/artists/shakhnazar-borboev.md), with [Make a Wish](content/films/make-a-wish-borboev.md), [ITOKIRI](content/films/itokiri.md) and [Kök Börü](content/films/kok-boru.md) and the studio's production accounts. New series: [PRODUCE9.COM](content/films/produce9-com.md) (Derek Kim), Episodes 1–4. New films: [The Last Tram of the Year](content/films/last-tram-junie-lau.md) (Junie Lau), [HOME, NOT ALONE](content/films/home-not-alone.md) (sssacccade), [AVA](content/films/ava-haggar-shoval.md) (Haggar Shoval), [Medusa](content/films/medusa-thousand-words.md) (Thousand Words FilmS), [We Have to Grow Up](content/films/we-have-to-grow-up.md) (Sho Akiyama), [つづきのページ](content/films/tsuzuki-no-page.md) (TechTalkNavigator) and [The Encounter](content/films/the-encounter-mimagie.md) (Miguel Ivanov). New music videos: [Abnormal](content/films/abnormal-ushizaru.md) (Ushizaru), [If Love Can Be Learned](content/films/if-love-can-be-learned.md) (Amy Tam) and [WHAT YEAR DO YOU LIVE IN?](content/films/what-year-do-you-live-in.md) (Javier Fan).

[Apocalypses, Connections and Delays](content/films/apocalypses-connections-and-delays.md) gains Episodes 2, 3, 4 and 6, and Episode 5 moves from X to YouTube. [Bird of Garbage](content/films/bird-of-garbage.md) plays in its English editions, with episode titles. [My Toxic Boss Is A Fox?](content/films/my-toxic-boss-is-a-fox.md) gains Episode 8, and [Raised by Wolves](content/films/nexus-raised-by-wolves.md) an anime version with its guide. The homepage opens with Make a Wish; DETOUR leaves the slate. Journal: [Three hundred and ninety-eight notes](content/updates/2027-01-01-three-hundred-and-ninety-eight-notes.md).

## January 2, 2027 — The price of cold

New artists: [Eric Hsiao](content/artists/eric-hsiao.md) with [THE THAW](content/films/the-thaw-eric-hsiao.md); [Soungyun Park and Woojin Park](content/artists/soungyun-park-woojin-park.md) with [MUTE](content/films/mute-soungyun-woojin-park.md) and [SILENT ASH](content/films/silent-ash.md); [おまっめ (Omamme)](content/artists/omamme.md) with [猫とおしゃべり、はじめました](content/films/neko-to-oshaberi.md); [Hugo Blendl](content/artists/hugo-blendl.md) with the series [Zero to Hero Academy](content/films/zero-to-hero-academy.md). New films: [KINDLING](content/films/kindling-heydin.md) (Heydin) and the feature [Lord of Souls: Night of the Dead](content/films/lord-of-souls-night-of-the-dead.md) (Epic AI Films), which joins the features guide. New series: [THE THREAD](content/films/the-thread-francesca-fini.md) (Francesca Fini) and [The Crimson Countess](content/films/the-crimson-countess.md) (Christopher Gwinn). New music videos: [Take Me Back](content/films/take-me-back-noiradevil.md) (NoiraDEVIL), [Wishful Thinking](content/films/wishful-thinking-kelly-boesch.md) (Kelly Boesch) and [Welcome to Infinity](content/films/welcome-to-infinity.md) (Astra Blue).

[Age Of Wonder](content/films/age-of-wonder.md) gains Part 3 and [Malfoid](content/films/malfoid-i-wasnt-joking.md) the episode Easy to Talk To. The homepage opens with THE THAW; Created leaves the slate. Journal: [The price of cold](content/updates/2027-01-02-the-price-of-cold.md).
