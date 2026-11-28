# Third-party notices

ASPEN Genesis uses third-party software, fonts and services, each under its own terms. Nothing in `LICENSE-DRAFT*.md` applies to them. This file is a technical notice, not legal advice. Last reviewed: 2026-11-28 (Order 010). The full list of dependencies, with versions and declared licenses, is in `docs/DEPENDENCY_INVENTORY.md` (generated; platform-specific binaries and per-package attribution texts were not individually audited).

## Direct dependencies
| Package | Version | License | Use |
|---|---|---|---|
| next | 16.4.6 | MIT | framework |
| react, react-dom | 19.3.0 | MIT | UI |
| zod | 4.6.7 | MIT | validation |
| jose | 6.2.18 | MIT | JWS (EdDSA) signing and verification |
| postgres | 4.1.1 | Unlicense | Postgres client |
| canonicalize | 5.1.0 | Apache-2.0 | RFC 8785 JSON canonicalization |
| ai (Vercel AI SDK) | 7.0.183 | Apache-2.0 | installed, **not imported** by the code |
| @ai-sdk/openai | 4.0.125 | Apache-2.0 | installed, **not imported** by the code |

Dev/test only (not served): vitest, fast-check, tsx, typescript, tailwindcss, @tailwindcss/turbopack, eslint, eslint-config-next, @types/*.

## Transitive dependencies (summary)
381 packages in the full tree (73 in the runtime tree): predominantly MIT (318), Apache-2.0 (29), ISC (12). Items that need attention, detailed in `docs/DEPENDENCY_INVENTORY.md`: one LGPL-3.0-or-later native library (libvips, via the optional `sharp` dependency of Next.js; not modified, not redistributed here, not used by the application's own code paths), MPL-2.0 build tools (`lightningcss`, `axe-core`), CC-BY-4.0 data (`caniuse-lite`), and a dual-licensed `json-schema` (AFL-2.1 OR BSD-3-Clause).

## Fonts
**Geist** and **Geist Mono** — Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font), licensed under the **SIL Open Font License 1.1** (full text: `licenses/Geist-OFL-1.1.txt`). Loaded at build time through `next/font/google` and self-hosted by the application. The OFL permits use, embedding and redistribution with the copyright notice and license text, and forbids selling the font software by itself. (Verified against the Google Fonts repository copy of the license on 2026-11-28; the upstream repository also carries `OFL.txt`.)

## Brand artwork
The ASPEN logo and symbol are the founder's identity artwork (Concept 04 "ALPHA"), developed by the founder with the assistance of an AI tool (see `docs/IP_ASSET_INVENTORY.md`); they are not third-party assets, but their **ownership is still to be confirmed**. The `public/brand/*` vector files were traced from the approved raster and are not a third-party font or stock asset.

## Origin of the project scaffold
Created with `create-next-app` (initial commit message "Initial commit from Create Next App"). Default Next.js sample SVGs remain in `public/` (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`) and are not used by the application.

## External services (not redistributed)
Vercel (hosting), Neon (Postgres), OpenAI API (LLM, optional). Their terms apply to the operator, not to repository readers. See `docs/PRIVACY_NOTE.md`.
