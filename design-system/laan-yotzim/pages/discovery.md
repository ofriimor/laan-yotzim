# Discovery page — implementation overrides

The generated [MASTER.md](../MASTER.md) is the unmodified UI UX Pro Max output for a directory/listing product. This page adapts it to a small Hebrew consumer app:

- Keep the engine's **App Shell + Filterable List + Detail Panel**, no marketing hero. The search panel is a sidebar on desktop and precedes results on mobile.
- Follow Swiss-style flat hierarchy: a white surface on a near-neutral background, crisp borders, no gradients, glass, decorative illustrations, or card shadows. Results are rows separated by dividers, not repeated decorative cards.
- Use the neutral surface approach, a single restrained navigational blue (`#244E8B` with white text), and green only for published open status. The engine's broad green/orange category palette is intentionally not used as decoration. The user explicitly rejected the prior AI-like visual direction.
- Use the system font stack for Hebrew, rather than the generated Latin-only Inter/Playfair pairing. No external font or animation dependency.
- Use native controls, SVG interface icons, visible focus, 44px interaction targets and reduced motion. No scroll reveal animation because the engine's example is unnecessary for result scanning.
- Place actual venue images alongside the venue name if available; otherwise use a compact text row with no placeholder or generic generated picture. Commons images must be explicitly linked by the venue in OSM and have verifiable author/license data.
- Keep the live search, filters, route time, opening window, favorites, navigation and booking links. Do not claim verified table availability or data not provided by the source.
