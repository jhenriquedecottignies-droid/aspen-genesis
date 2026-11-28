> **Update (Order 009):** the identity Concept 04 ALPHA was approved and implemented; see `docs/BRAND_GUIDELINES.md` and `public/brand/`. This handoff is kept as the original brief.

# Design handoff — where the official identity plugs in

The official logo, symbol, palette, typography, iconography, favicon and product identities are being developed separately (founder + ChatGPT). **Nothing here is a proposed logo.** Placeholders are neutral.

| Item | Replace in | Notes |
|---|---|---|
| Palette | `src/app/globals.css` (`@theme` tokens: `canvas, surface-1..3, line, line-strong, fg, fg-muted, fg-subtle, accent(+soft), allow, deny, review(+soft)`) | all colors in the app come from these tokens (verified: no hard-coded hex outside this file and the documentation page `/design-system`) |
| Typography | `--font-sans`, `--font-mono` in `globals.css` | system stack today; add a webfont with `next/font` if desired; type scale is in `docs/DESIGN_SYSTEM.md` |
| Logo / symbol | `src/ui/brand.tsx` → `BrandMark()` (28×28 footprint, `aria-hidden`) and `BRAND` (name, edition, tagline, motto) | shell header uses both |
| Product identities | `src/ui/brand.tsx` → `PRODUCTS` (id, name, role, `accent` CSS-variable slot) | names are fixed by the founder (PASSPORT, SANDBOX, SENTINEL, IMMUNE, BLACKBOX) |
| Iconography | `src/ui/kit.tsx` → `Icon` set (inline SVG) | decorative; meaning is always also in text |
| Favicon | `src/app/favicon.ico` (Next default today) and optionally `src/app/icon.*`, `apple-icon.*` | |
| Page title/description | `src/app/layout.tsx` metadata | |
| Component styling | `src/ui/kit.tsx` | all components consume tokens |

Rule to keep: state colors always paired with icon + text; minimum text 11 px; contrast measured ≥ 4.5:1 for normal text (0 failures on ~1,250 text nodes at 4 viewports, 2026-11-27).

## Brand architecture (Order 008)
**ASPEN — Master Brand**, endorsing **ASPEN PASSPORT, ASPEN SENTINEL, ASPEN SANDBOX, ASPEN IMMUNE, ASPEN BLACKBOX** (`MASTER_BRAND`, `PRODUCTS` in `src/ui/brand.tsx`). Only **PASSPORT and SENTINEL are functional** in this MVP (`functional: true`); the other three belong to the strategic vision and have **no invented interfaces**. Asset drop zone: `public/brand/README.md` (horizontal/vertical logo, symbol, favicon, monochrome, light/dark versions, product identities).
