<div align="center">

<img src="app-icon-512.png" width="148" alt="The Laan Yotzim logo: a cocktail and espresso on bottle green" />

# Laan Yotzim?

**לאן יוצאים?**

A little decision engine for the evenings when nobody knows where to go.<br />
Find a bar or café by the drive, the hour, the rating and the mood.

[**Open the app**](https://laan-yotzim-beta.vercel.app/)

[How it works](#how-it-works) · [Architecture](#architecture) · [Data you can trust](#data-you-can-trust) · [Run it](#run-it-locally)

</div>

<br />

## Overview

There is always that moment: two friends, one free evening, no idea which places are open or worth the drive. Laan Yotzim turns that conversation into a short list of places that fit the plan.

> *"A cocktail bar for tonight, up to a 20-minute drive, with a good rating."*

| | |
|---|---|
| **One request** | Hebrew or English free text, a bar or a café; no city selector |
| **The drive** | traffic-aware Google road routing, distance and estimated arrival time |
| **The hour** | published opening hours at arrival, not merely at departure |
| **The place** | ratings, review counts, real venue photography and map links |
| **The plan** | booking platform or published phone and website when available; Waze navigation |
| **On the phone** | RTL, responsive layout, home-screen icon, an interactive photographic wordmark |

## How it works

### Gemini understands. Google knows. Code decides.

The language model interprets the text into a small set of fields: place type, drive duration, time, rating, and mood. It is never trusted to invent a bar, photo, rating, route or available table. A validated search intent goes to Google Places; route durations and opening times come from the providers.

```mermaid
flowchart LR
    U([Text or drink choice]) --> I[Intent parser]
    I -->|Gemini when configured| V[Validated filters]
    I -->|Local fallback| V
    G[Browser location<br/>with permission] --> S
    V --> S[Places discovery<br/>category · keywords · distance]
    S --> P[(Google Places)]
    P --> R[Places routing summaries]
    R -->|Optional future route| T[(Google Routes)]
    R --> F
    T --> F[Filter · opening hours<br/>deduplicate · rank]
    F --> C([Venue cards])
    C --> B[Booking links · Waze]
    C --> W[Published venue website links]
```

- Three discovery strategies per category: popularity, proximity and text relevance.
- Provider results are filtered by rating, actual driving duration and arrival time.
- Unknown hours and unavailable reservation data are marked as unknown.
- If Gemini is unavailable, a local parser handles straightforward requests; it does not claim to be an AI response.

## Architecture

| Layer | Built with |
|---|---|
| Client | HTML, CSS and JavaScript; Hebrew RTL; photographic, responsive interface |
| Server | Node.js 20+, Vercel Serverless Functions |
| Language | Google Gemini, schema-validated intent; deterministic fallback |
| Places | Places API (New), signed photo requests and contributor attribution |
| Routing | Traffic-aware Google Places routing summaries; Routes matrix for future departures when configured |
| Ranking | deterministic filters, opening-hour evaluation, rating and review count |
| State | location in browser memory; favorite place IDs in local storage |

| Path | Responsibility |
|---|---|
| `index.html` · `hero.css` · `styles.css` | responsive homepage, motion, search and place cards |
| `app.js` | location consent, intent request, results, detail sheet and actions |
| `api/interpret.js` · `lib/intent.js` | structured language interpretation and validation |
| `api/search.js` · `lib/google.js` · `lib/places.js` | provider search, travel times, opening hours, filtering |
| `api/photo.js` · `lib/photo-token.js` | authenticated server-side photo retrieval |
| `api/venue-links.js` · `lib/venue-links.js` | on-demand public menu and booking link discovery with signed URLs and public-network restrictions |
| `tests/` | unit, provider-contract and responsive browser tests |

## Data you can trust

The app uses published venue information. It does not ship a fabricated list of businesses, guess missing ratings, or infer table availability from opening hours.

| Question | Answer source |
|---|---|
| Is it open when I arrive? | Current or regular hours, combined with the estimated drive |
| Is the place good? | Published rating and review count |
| Can I reserve? | Published booking acceptance, reservation link, phone or venue website when provided |
| Is there an available table at 21:00? | Not verified without a live booking-provider integration |
| Where can I see the menu? | Direct menu if published on the venue website; otherwise a clearly labeled lookup |

Results are a discovery shortlist, not an exhaustive directory. Actual conditions can change. Google Maps content and image contributors retain their attributions. See [Google Places policies](https://developers.google.com/maps/documentation/places/web-service/policies).

## Run it locally

Node.js 20+.

```bash
cp .env.example .env
npm test
npm run build
node --env-file=.env server.js
```

Open [localhost:3000](http://localhost:3000). No npm runtime packages are required.

| Environment variable | Purpose |
|---|---|
| `GOOGLE_MAPS_API_KEY` | server-side Maps key; enable Places API (New); Routes API for future departure estimates and multi-origin searches |
| `GOOGLE_MAPS_API_KEY_VARIABLE` | accepted alias for the existing Vercel variable |
| `GEMINI_API_KEY` | optional Gemini language interpretation |
| `GEMINI_MODEL` | optional model override |
| `ENABLE_VERCEL_AI_GATEWAY` | explicitly opt into Vercel Gateway credits instead of a direct Gemini key |
| `VERCEL_GEMINI_MODEL` | optional Gemini model on Vercel Gateway |
| `ALLOW_OPEN_DATA_FALLBACK` | explicitly opt into unrated OSM/OSRM local development, not production |

## Deployment and verification

The static client builds into `dist/` and the `api/` directory is deployed as serverless functions. Vercel settings live in `vercel.json`. Configure secrets in the deployment environment, never in this repository.

```bash
npm test
npm run build
```

The automated tests use synthetic fixtures and mocked API responses; they do not establish live provider access. In production, Google Places (New) is required. For single-origin searches, Places returns traffic-aware road summaries directly. Future departures use Routes when available; otherwise results explicitly label current traffic estimates. Gemini requires a direct key or explicit Vercel AI Gateway activation. Reservation availability remains unverified without provider-authorized inventory access. Published links are checked on demand without sending the user location. Set provider quotas and production-grade rate limits before broad public use.

<div align="center">

Designed and built by [Ofri Mor](https://github.com/ofriimor).

</div>

## Cloudflare Pages deployment

- Connect this repository to Cloudflare Pages, production branch `main`.
- Build command: `npm run build`; output directory: `dist`.
- `wrangler.toml` enables the Node compatibility required by signed photo URLs. Only `/api/*` invokes Functions; public assets are served directly.
- In the Pages project, add **secret** production variables `GOOGLE_MAPS_API_KEY_VARIABLE` (or `GOOGLE_MAPS_API_KEY`) and `GEMINI_API_KEY`. Never commit them. Use Google Cloud API quotas to cap spend. Direct Gemini works independently of Vercel.
- Google Places and Routes must be enabled. Until the keys are set, search fails explicitly instead of inventing data, and text interpretation uses the labelled local fallback.
- The Node server can verify published menu/reservation links using DNS-pinned HTTP. The Pages adapter intentionally does not enable that network crawler: use the place website or telephone link; reservation availability is not verified. No live booking is claimed.
- Local tests: `npm test`. A full deployment and real Google/Gemini smoke test require configured production secrets.
