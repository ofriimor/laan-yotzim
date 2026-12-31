# Naïve hospitality identity — active direction

## User-supplied references

The user supplied a palette reference and a screenshot of the Jolene bakery design, and specifically asked for Naïve Design with slightly crooked, chalk-like handwriting. This implementation uses the user's three colors and broad graphic-design principles; it is an original composition, not a reproduction of the referenced site.

## Research

- [Studio Frith on Jolene's living brand evolution](https://www.designweek.co.uk/studio-frith-on-jolenes-living-brand-evolution/) — confirms the role of playful, authentically imperfect hand-lettering in the identity. The restrained visual system around the mark is particularly relevant.
- [Amatic SC font details and license](https://fontsource.org/fonts/amatic-sc/about) — Hebrew and Latin hand-drawn display type by Vernon Adams, Ben Nathan and Thomas Jockin. SIL Open Font License 1.1.
- [Assistant](https://github.com/google/fonts/tree/main/ofl/assistant) — a legible Hebrew/Latin variable typeface under SIL OFL 1.1.
- [Jolene](https://www.jolenebakery.com/) — visual reference supplied by the user; no layouts, photos, brand elements or text copied.

## Palette

| Token | Value | Role |
|---|---|---|
| Bottle Green | #0F372B | Logo, search area, text, primary venue actions |
| Bone | #EFE7DA | Page background and text on bottle green |
| Vermilion | #E8392B | Accent in wordmark, original illustration, selected-control underline |
| Accessible deep red | #B92D23 | CTA background; contrast with light text |

## Typography and layout

- Amatic SC Regular for the oversized chalk-like Hebrew wordmark; Amatic SC Bold for short section headings. Assistant for readable labels, result data, names and actions.
- Self-hosted WOFF2 assets and included font licenses, no third-party font requests.
- A small, original generated hand-drawn illustration of a coffee cup and cocktail glass serves as a brand spot, not a place photograph. There is no generated/stock photographic hero.
- Wide horizontal search area under the wordmark, vivid bottle-green surface, sharp edges and simple controls; mobile stacks the same form.
- Cream two-column listings with thin separators; optional provider-attributed venue images only. No faux venue images or skeleton placeholders.
- Retain functional discovery, arrival-aware hours, midpoint search, local favorites, surprise and external links. The v3 generated master remains in the repository as provenance, but this file supersedes its prior palette and app-shell layout in response to explicit user feedback.

## v5: user-directed bottle-green canvas + Borot

User feedback supersedes the first v4 hierarchy: the entire page is now Bottle Green, not Bone. Bone is used for wordmark, text and compact field/action surfaces; Vermilion for the question mark and primary action. The earlier illustration is displayed as a monochrome cream ink silhouette by a CSS mask; the image is not a venue photo. A detail dialog remains bone for a printed-menu contrast.

The user explicitly requested the Borot typeface. Reuse the exact six font assets from their [el-borot-hamayim project](https://github.com/ofriimor/el-borot-hamayim/tree/main/public/fonts), including its original numerals and Montserrat OFL license. Source details are documented in [the original font build script](https://github.com/ofriimor/el-borot-hamayim/blob/main/scripts/font/build.py). Assistant is the fallback for non-Hebrew glyphs. No new font design was approximated. The old Amatic files remain in repository history, not in the new build.

## v6: original carved display lettering

The user's new typography reference inspired a custom compact wordmark face. New silhouettes are independently drawn in `scripts/build-wordmark.py` and compiled into `fonts/yotzim-display.ttf`; no font file or outlines were extracted from the reference site. It is a wordmark subset, not a complete Hebrew family. Use Yotzim Display only on the big masthead: cream **לאן**, vermilion **יוצאים**, cream question mark. Borot still handles all UI text. The original cream cup/cocktail illustration and green canvas stay unchanged.

## v7: editorial search-first entrance

User supplied two product landing-page references for scale and overlapping photography. The original identity now uses an oversized two-line cream/red wordmark and a generated transparent editorial photograph of a coupe and espresso cup. The green canvas remains dominant. A single cream text composer and explicit location controls form the primary user journey; the manual form is collapsed. After searching the title compacts and the result list becomes the focus. No reference site's interface, logo, or photograph is copied. The custom font subset is unchanged and Borot remains the body font.

## v8: mobile craft and progressive intent
Remove duplicate brand and chrome. Separate title and image on desktop; on narrow screens reserve the left side of the top word for the image and give the lower word its own unobscured row. A short original staggered entry animation is confined to the art region with reduced-motion fallback. Capsule radio choices ask what to find; selecting one changes the next prompt, with no city or manual-filter form. Location lives in a quiet corner action with 44 px target. The footer contains only a small privacy link. The new square app artwork is derived from the cocktail/coffee image and exposed via PNG touch icons and manifest. References: Apple-design-skill web, shape, motion and component guidance; Apple HIG Motion and Buttons. 
