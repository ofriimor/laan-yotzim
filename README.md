# לאן יוצאים? · Laan Yotzim

A mobile-first, Hebrew RTL place discovery app for choosing a bar or café by **driving time**, opening status and rating. Built without an AI API or a pre-filled venue database.

## Run locally

Requires Node.js 20+.

```bash
npm test
npm run build
npm start
```

Open http://localhost:3000. No npm dependencies are needed. To enable Google data locally, set `GOOGLE_MAPS_API_KEY` in the shell environment (do not expose the key in the browser or Git). With Node 20.6+, `node --env-file=.env server.js` can also load a private environment file.

## Data providers

- **Without a key:** OpenStreetMap (Overpass) for venues, opening-hours expressions and venue links; OSRM table service for actual road-network route durations (no traffic data). Unknown hours remain unknown. No made-up ratings, photos or menus. Open datasets may have incomplete coverage. Public demo infrastructure is only appropriate for light personal experimentation and may rate-limit or be unavailable; configure dedicated endpoints for higher traffic.
- **With a server-side Google Cloud key:** Places API (New) + Routes API. Nearby Search returns a limited candidate set (20 per category), the matrix computes traffic-aware driving times, and results are filtered against the requested minutes. Place photos are fetched on demand with author attribution. The default rating filter is 4.0+. Bayesian-style ranking accounts for review counts. Google Maps is clearly attributed.
- Menus are linked directly only if the source supplies a menu URL; otherwise the venue's website and/or Google Maps details are available. No menu content is inferred.
- The app is a discovery shortlist and not an exhaustive directory. Long-range search may miss venues beyond the candidate search radius. Opening hours and traffic estimates can change; verify with the venue.

## Deploy on Vercel

1. Import this repository in [Vercel](https://vercel.com/new). Keep the project at the repository root.
2. Use framework preset **Other**, build command `npm run build`, static output directory `dist`. The `api/` folder contains Vercel serverless functions. These settings are also in `vercel.json`.
3. Optional: create and restrict a Google Cloud API key to **Places API (New)** and **Routes API**. Enable those APIs, secure the key, configure project quotas and cost alerts, then add `GOOGLE_MAPS_API_KEY` as a Vercel environment variable (Production and Preview as appropriate). Redeploy.
4. If using the open-data fallback for more than personal/light testing, provide authorized/dedicated `OSM_OVERPASS_URL` and `OSRM_URL` endpoints.

Google requests are metered. No key is bundled. Search has a per-instance best-effort limit; production public traffic needs a persistent rate limiter and provider quota limits (billing alerts alone are not a hard spending cap). Calling search only on explicit submit avoids repeated calls from changing local filters. The client never stores Google place content; only user-selected place IDs are stored locally.

## Design

Warm off-white / forest green / burnt-orange editorial palette. The flow prioritizes the three inputs that matter: origin, type and maximum driving time. Uses semantic design tokens, visible keyboard focus, native accessible inputs/dialogs, responsive layout and reduced motion. Design references: [UI Styling](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/main/cli/assets/skills/ui-styling) and [Design System](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/main/cli/assets/skills/design-system).

## Verify

```bash
npm test
npm run build
```

Unit and integration tests mock external provider responses; they do not imply that live provider access has been verified. No sample venues are shipped in the app.

## Credits and policies

[OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [OSRM](https://project-osrm.org/) · [Google Places API](https://developers.google.com/maps/documentation/places/web-service/overview) · [Google Maps data policies](https://developers.google.com/maps/documentation/places/web-service/policies)

## Evening planner (v2)

- Arrival-aware opening hours: departure + route duration, followed by the selected stay (30–180 minutes), including crossing midnight in Asia/Jerusalem. Unsupported OSM syntax is deliberately unknown, not treated as open. Google current hours take precedence over regular hours. Published opening hours may differ from actual operation.
- Meet halfway: both driving routes must independently satisfy the travel limit. Candidates are drawn around the geographic midpoint, with results sorted by the difference between the two driving durations; this is a shortlist, not an exhaustive or mathematically optimal midpoint search.
- Atmosphere, price, and rating filters use provider fields/tags only. Unknown data is excluded if a strict filter is selected. "Surprise me" chooses among the first eight eligible venues with published hours covering the planned visit.
- Direct menu and booking links are shown when provided. If an Ontopo URL is missing, the app links to a venue-specific Ontopo web search; no reservation or live table availability is verified.
- OSM/OSRM remains the default with no key. Google Places/Routes can be enabled server-side via `GOOGLE_MAPS_API_KEY`; it is not committed or exposed to the client. The open data route estimate does not account for traffic or future departure time. Google fields and route queries can incur API charges.
- Design: responsive, accessible RTL with dark mode and system type; editorial photograph generated for atmosphere only (removed in v3).

### Design references
- [Apple design skill](https://github.com/BDEfvox/apple-design-skill)
- [Refactoring UI skill](https://github.com/jaywilburn/refactoring-ui-skill)
- [Anthropic frontend-design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design)
- [UI UX Pro Max design rules](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)

## Discovery interface (v3)

The generated UI UX Pro Max design system is saved in [design-system/laan-yotzim/MASTER.md](design-system/laan-yotzim/MASTER.md), with project-specific [discovery page overrides](design-system/laan-yotzim/pages/discovery.md). It was produced with the upstream engine:

```sh
python scripts/search.py "venue directory listing map search" --design-system -p "Laan Yotzim" --lang he --direction rtl --variance 3 --motion 1 --density 7 --format markdown --persist --output-dir /path/to/laan-yotzim
```

The page now uses an application shell, compact filter sidebar, list with dividers, and native details dialog. The prior generated atmospheric hero is removed entirely. In the OSM fallback, a photo is shown only for an explicitly venue-linked Wikimedia Commons file with a supported license and attribution verified via Commons imageinfo; absence/failure does not affect place search. Photos remain subject to availability. The Google photo path remains supported.

## Naïve brand identity (v4)

The latest visual direction follows the user's supplied color palette (#0F372B, #EFE7DA, #E8392B) and references Naïve hospitality design: slightly crooked handwritten titles, restrained flat color and original spot illustration. See [active brand direction and research](design-system/laan-yotzim/pages/naive-brand.md). Fonts are self-hosted, with OFL licenses in `fonts/`. The decorative `cheers.webp` is an original generated brand illustration, not a venue image; venue photography remains source-attributed. No changes to discovery or provider logic were required.

### V5 visual direction

In response to Ofri's feedback, Bottle Green (#0F372B) is the site-wide background and the exact Borot typeface from her `el-borot-hamayim` project is used, including the original three weights and numerical font files. Montserrat's OFL is retained for the numeral assets. The existing open-source Assistant font is used as a fallback. Bone and Vermilion are the foreground/interaction colors. No discovery logic changed.

### V6 wordmark

Original, self-hosted `Yotzim Display` lettering uses a compact set of Hebrew glyphs for the brand only: bold asymmetric silhouettes, small carved counters and a two-tone Bone/Vermilion wordmark against Bottle Green. The editable outlines and font build are in `scripts/build-wordmark.py` (Python + fonttools); the generated TTF is committed. It is not the commercial reference font or an extracted webfont. Borot remains the interface and body typeface. No search/backend functionality changed.

### V7 natural-language discovery

The landing screen uses oversized original Yotzim Display lettering and an original editorial cutout (`hero-drinks.webp`), preserving the Bottle Green, Bone, and Vermilion palette. The image is decorative, not a venue photograph. The main workflow is a short natural-language prompt and explicit location consent or city selection. Advanced manual controls remain available on demand.

- `POST /api/interpret` accepts only a short text query. Configure `GEMINI_API_KEY` and optionally `GEMINI_MODEL` (default `gemini-helium`) in the server/Vercel environment. The model outputs schema-constrained filters only; no model-generated place data is rendered. No coordinate is sent to the interpreter. The local interpreter is explicitly identified as basic search when the key is missing, model unavailable or response invalid.
- `POST /api/search` continues to use the Places and Routes APIs when `GOOGLE_MAPS_API_KEY` is configured, or OpenStreetMap/OSRM otherwise. Ratings, venue photos and direct menu URLs depend on the source. A clearly labeled menu search is available when a direct URL is missing. No fabricated results or ratings.
- The prompt supports type, travel limit (5–120 minutes), distance, departure, duration of visit, rating cutoff, opening-hours preference, vibe, and budget; limitations in provider metadata still apply. Location is controlled separately; additional manual options include meeting halfway.
- See [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output) and [models](https://ai.google.dev/gemini-api/docs/models) for API configuration. Configure billing limits and restrict server keys appropriately before enabling paid providers.

### V8 — iPhone-first guided discovery

The opening has no redundant masthead, city picker, manual filter form or duplicate footer brand. It asks one question with two native radio choices (bar / café), then adapts the natural-language composer. Search also works with text alone. Location permission is requested on entry (once per tab, never automatically repeated after denial), held only in memory and sent to search providers only when the visitor submits. A discreet location control retries or refreshes it; finding nearby places requires browser location permission. The old manual city and midpoint controls were removed from the interface per user direction; the backend retains its supported contract. Named region exclusions can be typed as `בלי אזור נתניה` or `לא בעיר חדרה` and are matched to published addresses only, not routes or demographic categories. No population classification is performed.

The brand mark and original beverage photograph occupy separate responsive regions with staggered, one-shot spring-like motion, disabled under Reduce Motion. Control design follows the Apple design skill's web, shape, motion, and action guidance while retaining the original brand colors and Hebrew display type. Added standalone web manifest, standard PNG icon sizes and Apple touch icon for Add to Home Screen; network search requires connectivity. 

## Quality search / photo-first release

Production requires `GOOGLE_MAPS_API_KEY` (Places API New and Routes API). Missing credentials return an explicit setup error instead of the previous unrated OpenStreetMap results. `ALLOW_OPEN_DATA_FALLBACK=true` is an optional local-development setting only. Configure credentials in Vercel's environment settings (never in the repository), redeploy, and test `/api/search` plus `/api/interpret`. The latter returns `parser: gemini` only when a real Gemini response is successfully validated; `parser: basic` and a reason identify fallback. Gemini uses `GEMINI_API_KEY` and defaults to `gemini-3.5-flash-lite`.

Discovery issues three bounded searches per selected category (nearby popularity, nearby distance, relevant Hebrew text), merges exact IDs and repeated normalized names within 150 m, and validates venue tags. It supports pubs, cocktail/wine bars, beer gardens, brewpubs and bar-and-grills; cafe searches include coffee shops and brunch venues. Only rated/reviewed candidates with actual provider photo metadata enter the main search route matrix. Open-on-arrival results are sorted by rating, then review count, then travel time. This is wider discovery, not exhaustive coverage; missing hours/photos or route data can omit a business. A place that closes during the estimated stay is explicitly marked. Photos are fetched lazily with a short-lived server-signed URL; the key remains server-side. Photo credits and direct source links are preserved in the larger detail image. Required compact Google Maps attribution remains visible.

**Billing controls:** configure a dedicated restricted Google Cloud key and provider quotas *before* assigning the key to the deployment. Text/Nearby Search and reviews/rating + photos are metered; a search can issue three requests per category and up to 60 route matrix elements by default (`MAX_ROUTE_CANDIDATES`). Photos each use a separate metered request; lazy loading reduces unused requests. A budget alert is not a spending cap. The current in-memory rate limit is only per function instance, not a globally enforced daily quota. Do not enable billing until usage limits have been configured and understood. Verify both provider connections with a public, non-personal test coordinate; do not log API keys or user location. 

### Release checks

`npm test` runs the deterministic provider-contract and intent tests. For a metered live verification using the **public centre of Beit Yitzhak**, run `node scripts/production-smoke.js` (override `SMOKE_BASE_URL` for preview). It verifies actual Gemini parsing, search quality, time limit, rating, open-on-arrival, and one real photo. A missing key deliberately fails this check; passing mocks do not prove API connectivity.

Optional local browser smoke test: install Playwright in a temporary development environment, start `PORT=3077 node server.js`, then run `node tests/mobile-smoke.cjs`. It can use a local Chromium binary via `CHROMIUM_PATH`; `TEST_URL` overrides the local URL. It exercises 320/375/390/430px and desktop, uses only synthetic venue cards and public town-centre test coordinates, checks no overflow or title/art overlap, image loading, location, rating order and detail opening. Physical Safari/iOS verification remains separate.

### Environment alias and visual refresh
The server accepts either `GOOGLE_MAPS_API_KEY` or `GOOGLE_MAPS_API_KEY_VARIABLE` (canonical name takes precedence), including the signed photo endpoint. Always keep the value server-side.
