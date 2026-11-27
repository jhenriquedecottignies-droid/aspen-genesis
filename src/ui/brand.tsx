"use client";
import { Icon } from "./kit";

/**
 * BRAND HANDOFF POINT. Everything the official identity (logo, symbol, palette, typography, iconography, favicon, product identities)
 * must replace lives here, in src/app/globals.css (@theme tokens) and in public/ + src/app/icon files. The marks below are
 * NEUTRAL PLACEHOLDERS, not a proposed logo.
 */
export const BRAND = { name: "ASPEN", edition: "Genesis", tagline: "Trust Infrastructure for Autonomous Intelligence", motto: "Build autonomy. Preserve control." } as const;

/** Product registry: names are fixed by the founder; `accent` is a CSS-variable slot so each product can get its own identity later. */
export const PRODUCTS = [
  { id: "passport", name: "PASSPORT", role: "Identity and delegated authority", accent: "var(--color-accent)", status: "in this build" },
  { id: "sentinel", name: "SENTINEL", role: "Execution firewall (ALLOW / DENY / REVIEW)", accent: "var(--color-accent)", status: "in this build" },
  { id: "sandbox", name: "SANDBOX", role: "Test consequences before production", accent: "var(--color-accent)", status: "roadmap" },
  { id: "immune", name: "IMMUNE", role: "Runtime detection and containment", accent: "var(--color-accent)", status: "roadmap" },
  { id: "blackbox", name: "BLACKBOX", role: "Evidence and forensic reconstruction", accent: "var(--color-accent)", status: "roadmap" },
] as const;

/** Placeholder symbol. Replace the body with the official symbol (SVG) — keep the 28×28 footprint and the aria-hidden. */
export function BrandMark() {
  return <span aria-hidden className="grid h-7 w-7 place-items-center rounded-md border border-accent/50 bg-accent-soft text-accent"><Icon.shield /></span>;
}
