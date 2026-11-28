# Official brand assets — drop zone

Files to be delivered by the founder (+ ChatGPT). Nothing here is a proposed logo; the app uses neutral placeholders until these exist.

| File (suggested name) | Purpose |
|---|---|
| `aspen-logo-horizontal.svg` | master brand, horizontal lockup |
| `aspen-logo-vertical.svg` | master brand, vertical lockup |
| `aspen-symbol.svg` | isolated symbol |
| `aspen-mono-black.svg`, `aspen-mono-white.svg` | monochrome versions |
| `aspen-on-light.svg`, `aspen-on-dark.svg` | versions for light and dark backgrounds |
| `passport-*.svg`, `sentinel-*.svg`, `sandbox-*.svg`, `immune-*.svg`, `blackbox-*.svg` | product identities (only PASSPORT and SENTINEL are functional in the MVP) |
| `src/app/favicon.ico` (+ optional `icon.*`, `apple-icon.*`) | favicon |

Then wire them in `src/ui/brand.tsx` (`BrandMark`, `ASSET_SLOTS`), tokens in `src/app/globals.css`, fonts via `--font-sans` / `--font-mono`. See `docs/DESIGN_HANDOFF.md`.
