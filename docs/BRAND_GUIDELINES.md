# ASPEN — Brand Guidelines (v1.0, FLIP 01)

**Status:** identity **Concept 04 — ALPHA approved by the founder for FLIP 01** (Execution Order 009). Creative exploration is closed; refinements or a rebrand belong to FLIP 02.
**Not claimed:** no trademark availability, clearance or registration is claimed for the name ASPEN, the product names, or the logo. No legal search was performed. See `LICENSE-DRAFT.md` §7 (unchanged by this order).
Source artwork: `public/brand/source/concept-04-alpha.png` (820 × 506 px raster supplied by the founder). The vector files below were traced from it (see *Vectorization*).

## 1. Brand concept
ASPEN is **The Trust Infrastructure for Autonomous Intelligence**. Institutional signature: **AUTONOMY · GOVERNANCE** (changed from "AUTONOMY · GOVERNANCE · TRUST" by founder decision, Order 011-A.1; the source artwork `public/brand/source/concept-04-alpha.png` still shows the earlier three-word line and is kept unaltered as the approved reference). Promise: **Build autonomy. Preserve control.**
Personality: an institutional infrastructure company: authoritative, mature, precise. Monochrome, minimal, no ornament. Quality references (not to be copied): Palantir, Anduril, Linear, Vercel.

## 2. Logo
- **Symbol:** a geometric letter **A**: a solid triangular body with a notch rising from the base and a small trapezoidal bar inside the notch.
- **Wordmark:** **ASPEN**, upper case, robust geometric sans, as drawn in the approved artwork (it is artwork, **not** a font to be retyped).
- **Lockups:** horizontal (primary) and vertical; the symbol may be used alone.
- **Versions:** positive (Obsidian `#0B0D10` on light) and negative (White `#FFFFFF` on dark). Dark mode is the primary experience, so negative is the default in the product.

### Measurements (from the vector files, in artwork units)
| Item | Value |
|---|---|
| Symbol | 212.4 × 156.6 (aspect ≈ 1.356 : 1) |
| Wordmark | 433.9 wide × 84.3 cap height |
| Horizontal lockup | 685.2 × 156.6 (aspect ≈ 4.375 : 1) |
| Gap symbol → wordmark (horizontal) | ≈ 39 (as in the approved artwork) |
| Vertical lockup | 433.9 × 325.1; symbol centered over the wordmark; gap = cap height (84.3) |

### Clear space
Keep a clear zone of **X = the cap height of the wordmark** (≈ 0.54 × symbol height) on all four sides. No text, edges or other graphics inside it.

### Minimum size (recommendation, not measured on devices)
Horizontal lockup ≥ 96 px wide (screen) or 25 mm (print). Symbol alone ≥ 16 px (favicon) or 6 mm.

### Permitted
- Positive on light and negative on dark/Obsidian/Graphite backgrounds with adequate contrast.
- A single flat colour: Obsidian, White, or Glacier `#F4F6F8` on dark.
- Scaling proportionally.

### Prohibited
- Redrawing, re-spacing, rotating, skewing, stretching, outlining, or changing the proportions of the symbol.
- Adding gold, blue or any colour to the logo; Trust Blue is an **interface** colour only.
- Gradients, shadows, glows, metallic or 3D effects, textures, outlines.
- Retyping the wordmark in a font, changing its case or letter-spacing.
- Placing the logo on busy imagery or low-contrast backgrounds.
- Combining the logo with a product name in a new lockup (see §6).
- Using the identity to suggest a registered trademark (®) or availability.

## 3. Colour
Brand palette (monochrome institutional):
| Name | Hex | Use |
|---|---|---|
| Obsidian | `#0B0D10` | Page background, logo (positive) |
| Graphite | `#171C23` | Raised surfaces |
| Steel | `#A3AFBF` | Secondary text |
| Glacier | `#F4F6F8` | Primary text on dark, light surfaces |
| White | `#FFFFFF` | Logo (negative) |

Functional colours (**interface only, never in the logo**): **Trust Blue** `#3978F6` (focus, active, links, "real LLM" marker), **ALLOW** `#32C48D`, **DENY** `#E85D68`, **REVIEW** `#E7B34E`. Decision colours are always paired with an icon and a text label.
Additional neutrals derived for the UI: surface `#11151A`, hairline `#232B34`, strong hairline `#343F4B`, tertiary text `#8591A1`, small-text blue `#6C9BF8` (Trust Blue tuned for ≥ 4.5 : 1 on dark). Tokens live in `src/app/globals.css`.
Avoid: neon, gradients, decorative colour, many bordered cards.

## 4. Typography
- **Interface:** Geist (sans) and Geist Mono (identifiers, digests, fingerprints), self-hosted by `next/font`.
- **Hierarchy:** page title 24–28 semibold; section label 11 px caps, letter-spaced `0.14em`; body 14; tables 13; figures use tabular numbers.
- **Signature:** `AUTONOMY · GOVERNANCE` in upper case, wide letter-spacing, Steel colour. Not part of the logo file. The descriptor *The Trust Infrastructure for Autonomous Intelligence* and the promise *Build autonomy. Preserve control.* are unchanged.
- The interface stays in **English**.

## 5. Assets (`public/brand/`)
| File | Purpose |
|---|---|
| `svg/aspen-horizontal-{positive,negative}.svg` | primary lockup |
| `svg/aspen-vertical-{positive,negative}.svg` | vertical lockup |
| `svg/aspen-symbol-{positive,negative}.svg` | symbol alone |
| `png/aspen-{horizontal,vertical,symbol}-{positive,negative}.png` | transparent PNGs (2400 / 1600 / 1024 px wide) |
| `png/aspen-app-icon-{512,1024}.png` | application icon (Glacier symbol on Obsidian) |
| `png/aspen-og-1200x630.png` | Open Graph image (also `src/app/opengraph-image.png`) |
| `src/app/{favicon.ico,icon.png,apple-icon.png}` | favicon and icons |
| `source/concept-04-alpha.png` | approved source artwork (raster) |
A copy lives in the founder's vault: `03-PROJETOS/ASPEN/Brand/`.

### Vectorization
The symbol was reconstructed as straight-edged polygons by fitting lines to the contour of the source artwork and intersecting them (sharp corners); coverage differs from the source by < 1 % per pixel on average, and the remaining difference comes from the source's own anti-aliasing. The wordmark was traced from the source at 8× resolution (polygons, no redraw). **Limitation:** the source is an 820 px raster, so edges of the wordmark carry a small amount of the source's softness; if a vector master exists, replace these files with it.

## 6. Brand architecture
**ASPEN** is the **Master Brand**. Products share its identity; there are no independent brands.
| Product | Descriptor | Status |
|---|---|---|
| ASPEN PASSPORT | Identity & Authority | functional in this version |
| ASPEN SENTINEL | Runtime Authorization | functional in this version |
| ASPEN SANDBOX | Simulation & Testing | roadmap, not implemented |
| ASPEN IMMUNE | Detection & Containment | roadmap, not implemented |
| ASPEN BLACKBOX | Evidence & Forensics | roadmap, not implemented |
Product names are written `ASPEN <NAME>` in upper case, set in the interface font (no separate product logos exist). Roadmap products never get screens or invented interfaces.

## 7. Imagery direction
Prefer product evidence over stock imagery: real interface captures, diagrams of authority chains, and dark, quiet, high-contrast compositions. If photography is ever used: restrained, desaturated, infrastructural subjects (networks, facilities, hardware), no people-pointing-at-screens, no neon or "AI brain" clichés. Charts and diagrams use the palette in §3 only.

## 8. Voice
Institutional, precise, calm. Short sentences. State what is real and what is simulated. Say "decides", "authorizes", "preserves"; avoid hype, superlatives and fear. Use *Build autonomy. Preserve control.* as the sign-off, and never claim that prompt injection is eliminated or that an audit was independent.

## 9. Status and changes
Approved for FLIP 01 only. Changes require founder approval and a new entry in the Decision Log.
