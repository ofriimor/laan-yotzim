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
