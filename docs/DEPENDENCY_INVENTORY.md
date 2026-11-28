# Dependency inventory (generated 2026-11-28, Order 010)

Generated with `pnpm licenses list --json` on the developer machine (macOS x64). **Limits:** it lists the packages installed for *this* platform, so optional platform-specific binaries for the Vercel (Linux) build (for example the `sharp` libvips and `lightningcss` binaries) may differ from this list; licenses are those declared in each package's metadata and were **not** legally verified; no per-package attribution text was collected. This is a technical inventory, not legal advice.

## Direct dependencies (package.json)

| Package | Version | License | Tree | Note |
|---|---|---|---|---|
| @ai-sdk/openai | 4.0.125 | Apache-2.0 | runtime | UNUSED in src/ (installed, not imported) |
| @tailwindcss/turbopack | 4.3.3 | MIT | dev/test |  |
| @types/node | 20.19.43 | MIT | runtime |  |
| @types/react | 19.3.3 | MIT | dev/test |  |
| @types/react-dom | 19.3.0 | MIT | dev/test |  |
| ai | 7.0.183 | Apache-2.0 | runtime | UNUSED in src/ (installed, not imported) |
| canonicalize | 5.1.0 | Apache-2.0 | runtime | RFC 8785 JSON canonicalization |
| eslint | 9.39.5 | MIT | dev/test |  |
| eslint-config-next | 16.4.6 | MIT | dev/test |  |
| fast-check | 4.11.0 | MIT | dev/test |  |
| jose | 6.2.18 | MIT | runtime | JWS EdDSA signing/verification |
| next | 16.4.6 | MIT | runtime | framework |
| postgres | 4.1.1 | Unlicense | runtime | Postgres client |
| react | 19.3.0 | MIT | runtime | UI |
| react-dom | 19.3.0 | MIT | runtime | UI |
| tailwindcss | 4.3.3 | MIT | dev/test |  |
| tsx | 4.23.15 | MIT | dev/test |  |
| typescript | 5.9.3 | Apache-2.0 | dev/test |  |
| vitest | 5.1.2 | MIT | dev/test |  |
| zod | 4.6.7 | MIT | runtime | schema validation |

## Summary by license

| License | Runtime tree (73) | All incl. dev (381) |
|---|---|---|
| MIT | 49 | 318 |
| Apache-2.0 | 13 | 29 |
| ISC | 5 | 12 |
| BSD-2-Clause | 0 | 7 |
| MPL-2.0 | 0 | 3 |
| BlueOak-1.0.0 | 0 | 3 |
| BSD-3-Clause | 1 | 2 |
| (AFL-2.1 OR BSD-3-Clause) | 1 | 1 |
| 0BSD | 1 | 1 |
| CC0-1.0 | 0 | 1 |
| Python-2.0 | 0 | 1 |
| LGPL-3.0-or-later | 1 | 1 |
| Unlicense | 1 | 1 |
| CC-BY-4.0 | 1 | 1 |

## Items that need attention

- **LGPL-3.0-or-later**: `@img/sharp-libvips-*` (native libvips used by `sharp`, an optional dependency of Next.js image optimization). Dynamically linked, not modified, not redistributed by this repository (installed by the package manager). The application does not use Next image optimization (`unoptimized`). If a binary distribution is ever made, LGPL obligations (notice, relinking) must be reviewed.
- **MPL-2.0** (dev/build only): `lightningcss*` (Tailwind build), `axe-core` (dev). File-level copyleft; not modified, not redistributed.
- **CC-BY-4.0**: `caniuse-lite` (data, via browserslist). Attribution to the Browserslist/caniuse data is required if redistributed.
- **(AFL-2.1 OR BSD-3-Clause)**: `json-schema` (dual license; choose BSD-3-Clause).
- **BlueOak-1.0.0, Python-2.0, CC0-1.0, 0BSD, Unlicense**: permissive; keep notices where required.
- **`ai` and `@ai-sdk/openai` are installed but not imported by the application** (the LLM is called through plain REST). They can be removed in a later, separately approved change.
- **Fonts:** Geist and Geist Mono (SIL OFL 1.1, Copyright 2024 The Geist Project Authors), loaded by `next/font/google` at build time and self-hosted by the app. See `THIRD_PARTY_NOTICES.md` and `licenses/Geist-OFL-1.1.txt`.

## Runtime dependency tree (73 packages)

| Package | Version | License |
|---|---|---|
| @ai-sdk/gateway | 4.0.156 | Apache-2.0 |
| @ai-sdk/openai | 4.0.125 | Apache-2.0 |
| @ai-sdk/provider | 4.0.39 | Apache-2.0 |
| @ai-sdk/provider-utils | 5.0.85 | Apache-2.0 |
| @babel/code-frame | 7.29.7 | MIT |
| @babel/compat-data | 7.29.7 | MIT |
| @babel/core | 7.29.13 | MIT |
| @babel/generator | 7.29.15 | MIT |
| @babel/helper-compilation-targets | 7.29.13 | MIT |
| @babel/helper-globals | 7.29.7 | MIT |
| @babel/helper-module-imports | 7.29.7 | MIT |
| @babel/helper-module-transforms | 7.29.14 | MIT |
| @babel/helper-string-parser | 7.29.15 | MIT |
| @babel/helper-validator-identifier | 7.29.7 | MIT |
| @babel/helper-validator-option | 7.29.7 | MIT |
| @babel/helpers | 7.29.15 | MIT |
| @babel/parser | 7.29.15 | MIT |
| @babel/template | 7.29.7 | MIT |
| @babel/traverse | 7.29.15 | MIT |
| @babel/types | 7.29.15 | MIT |
| @img/colour | 1.1.0 | MIT |
| @img/sharp-darwin-x64 | 0.35.5 | Apache-2.0 |
| @img/sharp-libvips-darwin-x64 | 1.3.4 | LGPL-3.0-or-later |
| @jridgewell/gen-mapping | 0.3.13 | MIT |
| @jridgewell/remapping | 2.3.5 | MIT |
| @jridgewell/resolve-uri | 3.1.3 | MIT |
| @jridgewell/sourcemap-codec | 1.6.0 | MIT |
| @jridgewell/trace-mapping | 0.3.31 | MIT |
| @next/env | 16.4.6 | MIT |
| @next/swc-darwin-x64 | 16.4.6 | MIT |
| @standard-schema/spec | 1.1.0 | MIT |
| @swc/helpers | 0.5.23 | Apache-2.0 |
| @types/node | 20.19.43 | MIT |
| @vercel/oidc | 3.2.0 | Apache-2.0 |
| @workflow/serde | 4.1.0 | Apache-2.0 |
| ai | 7.0.183 | Apache-2.0 |
| baseline-browser-mapping | 2.11.39 | Apache-2.0 |
| browserslist | 4.29.6 | MIT |
| caniuse-lite | 1.0.30001828 | CC-BY-4.0 |
| canonicalize | 5.1.0 | Apache-2.0 |
| client-only | 0.0.1 | MIT |
| convert-source-map | 2.0.0 | MIT |
| debug | 4.4.3 | MIT |
| detect-libc | 2.1.2 | Apache-2.0 |
| electron-to-chromium | 1.5.494 | ISC |
| escalade | 3.2.0 | MIT |
| eventsource-parser | 3.1.1 | MIT |
| gensync | 1.0.0-beta.2 | MIT |
| jose | 6.2.18 | MIT |
| js-tokens | 4.0.0 | MIT |
| jsesc | 3.1.0 | MIT |
| json-schema | 0.4.0 | (AFL-2.1 OR BSD-3-Clause) |
| json5 | 2.2.3 | MIT |
| lru-cache | 5.1.1 | ISC |
| ms | 2.1.3 | MIT |
| nanoid | 3.3.20 | MIT |
| next | 16.4.6 | MIT |
| node-releases | 2.0.66 | MIT |
| picocolors | 1.1.1 | ISC |
| postcss | 8.5.23 | MIT |
| postgres | 4.1.1 | Unlicense |
| react | 19.3.0 | MIT |
| react-dom | 19.3.0 | MIT |
| scheduler | 0.28.0 | MIT |
| semver | 6.3.2,7.8.6 | ISC |
| sharp | 0.35.5 | Apache-2.0 |
| source-map-js | 1.2.4 | BSD-3-Clause |
| styled-jsx | 5.1.6 | MIT |
| tslib | 2.9.1 | 0BSD |
| undici-types | 6.21.0 | MIT |
| update-browserslist-db | 1.4.0 | MIT |
| yallist | 3.1.1 | ISC |
| zod | 4.6.7 | MIT |
