"use client";
import { Icon } from "./kit";

/**
 * BRAND HANDOFF POINT. Everything the official identity (logo, symbol, palette, typography, iconography, favicon, product identities)
 * must replace lives here, in src/app/globals.css (@theme tokens) and in public/ + src/app/icon files. The marks below are
 * NEUTRAL PLACEHOLDERS, not a proposed logo.
 */
export const BRAND = { name: "ASPEN", edition: "Genesis", tagline: "Trust Infrastructure for Autonomous Intelligence", motto: "Build autonomy. Preserve control." } as const;

/** Brand architecture: ASPEN is the Master Brand; five endorsed products. Names are fixed by the founder. */
export const MASTER_BRAND = { id: "aspen", name: "ASPEN" } as const;
/**
 * Only PASSPORT and SENTINEL are functional in the MVP. The others belong to the future strategic vision and must NOT get
 * invented interfaces: `functional: false` products are never rendered as product screens.
 * `accent` is a CSS-variable slot so each product can receive its own identity later.
 */
export const PRODUCTS = [
  { id: "passport", name: "PASSPORT", displayName: "ASPEN PASSPORT", role: "Identity and delegated authority", accent: "var(--color-accent)", functional: true },
  { id: "sentinel", name: "SENTINEL", displayName: "ASPEN SENTINEL", role: "Execution firewall (ALLOW / DENY / REVIEW)", accent: "var(--color-accent)", functional: true },
  { id: "sandbox", name: "SANDBOX", displayName: "ASPEN SANDBOX", role: "Test consequences before production", accent: "var(--color-accent)", functional: false },
  { id: "immune", name: "IMMUNE", displayName: "ASPEN IMMUNE", role: "Runtime detection and containment", accent: "var(--color-accent)", functional: false },
  { id: "blackbox", name: "BLACKBOX", displayName: "ASPEN BLACKBOX", role: "Evidence and forensic reconstruction", accent: "var(--color-accent)", functional: false },
] as const;

/** Where the official brand files will be dropped (all null today = neutral placeholders are used). Served from /public/brand/. */
export const ASSET_SLOTS = {
  logoHorizontal: null, logoVertical: null, symbol: null, favicon: "src/app/favicon.ico (replace file)",
  monochrome: null, onLight: null, onDark: null, productSymbols: { passport: null, sentinel: null, sandbox: null, immune: null, blackbox: null },
} as const;

/** Placeholder symbol. Replace the body with the official symbol (SVG) — keep the 28×28 footprint and the aria-hidden. */
export function BrandMark() {
  return <span aria-hidden className="grid h-7 w-7 place-items-center rounded-md border border-accent/50 bg-accent-soft text-accent"><Icon.shield /></span>;
}
