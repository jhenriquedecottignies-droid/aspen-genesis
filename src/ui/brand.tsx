import Image from "next/image";

/**
 * ASPEN brand layer. Identity: Concept 04 "ALPHA" (approved for FLIP 01, Order 009). The symbol and wordmark are vectorized from the approved
 * artwork and live in /public/brand (svg, png, source). Never redraw, recolor beyond the monochrome versions, or add effects: docs/BRAND_GUIDELINES.md.
 * Brand identity approved for FLIP 01 only. No trademark availability or registration is claimed.
 */
export const BRAND = { name: "ASPEN", edition: "Genesis", descriptor: "The Trust Infrastructure for Autonomous Intelligence", pillars: "Autonomy · Governance", motto: "Build autonomy. Preserve control." } as const;

/** Brand architecture: ASPEN is the Master Brand; the five products share its identity (no independent brands). Names are fixed by the founder. */
export const MASTER_BRAND = { id: "aspen", name: "ASPEN", role: "Master Brand" } as const;
/**
 * All five products exist in this version at a first functional level (v0.1 "minimal functional"): each has a working screen, real engines/data and tests.
 * They are not equally mature: PASSPORT and SENTINEL are the deepest; SANDBOX, IMMUNE and BLACKBOX are first versions. Digital Risk Twin is NOT a product
 * and is not implemented (see the Authority & Exposure figures on the Command Center, which only read existing data).
 */
export const PRODUCTS = [
  { id: "sandbox", name: "SANDBOX", displayName: "ASPEN SANDBOX", role: "Test Before Trust", phase: "Before", href: "/sandbox", functional: true },
  { id: "passport", name: "PASSPORT", displayName: "ASPEN PASSPORT", role: "Identity & Authority", phase: "Identity", href: "/passport", functional: true },
  { id: "sentinel", name: "SENTINEL", displayName: "ASPEN SENTINEL", role: "Runtime Authorization", phase: "Runtime", href: "/sentinel", functional: true },
  { id: "immune", name: "IMMUNE", displayName: "ASPEN IMMUNE", role: "Detection & Containment", phase: "Response", href: "/immune", functional: true },
  { id: "blackbox", name: "BLACKBOX", displayName: "ASPEN BLACKBOX", role: "Evidence & Forensics", phase: "Forensics", href: "/blackbox", functional: true },
] as const;

export const ASSET_PATHS = {
  horizontal: { positive: "/brand/svg/aspen-horizontal-positive.svg", negative: "/brand/svg/aspen-horizontal-negative.svg" },
  vertical: { positive: "/brand/svg/aspen-vertical-positive.svg", negative: "/brand/svg/aspen-vertical-negative.svg" },
  symbol: { positive: "/brand/svg/aspen-symbol-positive.svg", negative: "/brand/svg/aspen-symbol-negative.svg" },
} as const;

/** The approved symbol, inline, filled with currentColor (monochrome). Aspect ratio of the artwork: 0 0 212.36 156.62. */
export function BrandMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  const [, , w, h] = "0 0 212.36 156.62".split(" ").map(Number);
  return (
    <svg aria-hidden viewBox="0 0 212.36 156.62" width={(size * w) / h} height={size} className={className} fill="currentColor" fillRule="evenodd" focusable="false"><path d="M86.3 0 L124.56 0 L212.36 156.62 L163.32 156.62 L104.09 50.67 L45.94 156.5 L0 156.5ZM80.86 124.38 L127.6 124.38 L145.44 156.46 L63.18 156.59Z" /></svg>
  );
}

/** Horizontal lockup (symbol + wordmark), negative (light on dark) by default since dark mode is the primary experience. */
export function BrandLockup({ height = 22, tone = "negative" }: { height?: number; tone?: "positive" | "negative" }) {
  return <Image src={ASSET_PATHS.horizontal[tone]} alt="ASPEN" width={Math.round(height * 4.375)} height={height} priority unoptimized />;
}
