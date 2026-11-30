"use client";
import { Button, BudgetBar, Card, Chip, DecisionBadge, EmptyState, ErrorNotice, Icon, KV, Notice, PageHeader, Skeleton, SourceBadge, Stat, Table } from "@/ui/kit";
import { useT } from "@/i18n";

const COLORS = [["canvas · Obsidian", "#0B0D10", "Page background"], ["surface-1", "#11151A", "Panels"], ["surface-2 · Graphite", "#171C23", "Raised surfaces, inputs"], ["surface-3", "#1F262F", "Hover / skeleton"],
  ["line", "#232B34", "Hairline border"], ["line-strong", "#343F4B", "Emphasis border"], ["fg · Glacier", "#F4F6F8", "Primary text"], ["fg-muted · Steel", "#A3AFBF", "Secondary text (≈ 8:1 on Obsidian)"], ["fg-subtle", "#8591A1", "Tertiary text (≈ 5.5:1)"],
  ["accent · Trust Blue", "#3978F6", "Functional only: focus, active, links, real-LLM marker"], ["allow", "#32C48D", "ALLOW / execution"], ["deny", "#E85D68", "DENY / block"], ["review", "#E7B34E", "REVIEW / held"], ["White", "#FFFFFF", "Brand: logo on dark"]];
/** Renders a translated string with inline <c> (code) tags. */
function Rich({ text }: { text: string }) {
  return <>{text.split(/(<c>.*?<\/c>)/g).map((p, n) => (p.startsWith("<c>") ? <code key={n} className="font-mono">{p.slice(3, -4)}</code> : p))}</>;
}
export default function DesignSystem() {
  const { t } = useT();
  return (
    <>
      <PageHeader eyebrow={t("ASPEN · Brand identity")} title={t("Design system")} subtitle={t("Tokens and components of the Concept 04 ALPHA identity, approved for FLIP 01. Dark-first. See docs/BRAND_GUIDELINES.md. No trademark availability or registration is claimed.")} />
      <Card title={t("Color tokens")} className="mb-5"><ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{COLORS.map(([n, h, d]) => (<li key={n} className="flex items-center gap-2"><span aria-hidden className="h-8 w-8 shrink-0 rounded-md border border-line-strong" style={{ background: h }} /><div><div className="font-mono text-xs">{n}</div><div className="text-[11px] text-fg-subtle">{h} · {t(d)}</div></div></li>))}</ul>
        <p className="mt-3 text-xs text-fg-muted">{t("State colors are always paired with an icon and a text label (ALLOW ✓, DENY ✕, REVIEW ‖). Contrast ratios are computed approximations, not a formal audit.")}</p></Card>
      <div className="mb-5 grid gap-5 md:grid-cols-2">
        <Card title={t("Typography")}><div className="space-y-1.5"><div className="text-2xl font-semibold tracking-tight">{t("Page title · 24/32 semibold")}</div><div className="text-lg font-semibold">{t("Section title · 18")}</div><div className="text-sm">{t("Body · 14/22 (Geist)")}</div><div className="text-xs text-fg-muted">{t("Table / meta · 12")}</div><div className="text-[11px] uppercase tracking-[0.08em] text-fg-subtle">{t("Overline · 11 caps")}</div><div className="font-mono text-xs text-fg-muted">{t("Geist Mono · ids, digests, fingerprints")}</div></div></Card>
        <Card title={t("Spacing, radius, borders")}><p className="text-sm text-fg-muted"><Rich text={t("4-px scale (Tailwind default): 1·2·3·4·6·8. Radii: 4 / 6 / 10. Borders are 1-px hairlines (<c>line</c>); emphasis uses <c>line-strong</c>. Surfaces differ by a few percent of lightness, not by shadow.")} /></p></Card>
      </div>
      <Card title={t("Decision and source indicators")} className="mb-5"><div className="flex flex-wrap items-center gap-2"><DecisionBadge decision="ALLOW" /><DecisionBadge decision="DENY" /><DecisionBadge decision="REVIEW" /><SourceBadge source="real_agent" /><SourceBadge source="deterministic_fallback" /><SourceBadge source="deterministic_scenario" /><SourceBadge source="human_authority" /><Chip tone="allow">ACTIVE</Chip><Chip tone="deny">REVOKED</Chip><Chip tone="review">EXPIRED</Chip><Chip tone="accent">delegated</Chip></div></Card>
      <div className="mb-5 grid gap-5 md:grid-cols-2">
        <Card title={t("Buttons")}><div className="flex flex-wrap gap-2"><Button>{t("Primary")}</Button><Button variant="secondary">{t("Secondary")}</Button><Button variant="ghost">{t("Ghost")}</Button><Button busy>{t("Loading")}</Button><Button disabled>{t("Disabled")}</Button></div></Card>
        <Card title={t("Identity and budget")}><div className="mb-3 flex items-center gap-3"><span aria-hidden className="grid h-10 w-10 place-items-center rounded-md border border-accent/40 bg-accent-soft text-accent-fg"><Icon.agent /></span><div><div className="font-semibold">{t("Finance Agent")}</div><div className="font-mono text-xs text-fg-subtle">finance-llm</div></div></div><BudgetBar consumed={800000} cap={1000000} /><dl className="mt-2"><KV k={t("Scope")}>payments.transfer</KV></dl></Card>
      </div>
      <div className="mb-5 grid gap-5 md:grid-cols-3"><Stat label={t("Stat tile")} value="R$ 8,000.00" hint={t("supporting text")} /><Stat label={t("Allowed")} value="2" tone="allow" /><Stat label={t("Blocked")} value="1" tone="deny" /></div>
      <Card title={t("Table")} className="mb-5"><Table head={[t("Agent"), t("Decision"), t("Amount")]}><tr><td className="px-3 py-2 font-mono">agent-a</td><td className="px-3 py-2"><DecisionBadge decision="ALLOW" size="sm" /></td><td className="px-3 py-2 tabular-nums">R$ 4,000,00</td></tr></Table></Card>
      <div className="mb-5 grid gap-5 md:grid-cols-3"><Card title={t("Loading")}><Skeleton className="h-10" /></Card><Card title={t("Empty")}><EmptyState title={t("Nothing here yet")} hint={t("Explain what to do next.")} /></Card><Card title={t("Error / notice")}><div className="space-y-2"><ErrorNotice>{t("Request failed. Please try again.")}</ErrorNotice><Notice>{t("Neutral informational notice.")}</Notice></div></Card></div>
      <Card title={t("Navigation, responsiveness, accessibility")}><ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted"><li>{t("Six sections: Command Center, PASSPORT, SENTINEL, Authority Flow, Authorization Center, Activity & Logs. Sidebar on desktop; horizontal scroll nav on small screens.")}</li><li><Rich text={t("Skip link, visible focus ring, semantic landmarks, table captions and scoped headers, <c>aria-live</c> on results, <c>prefers-reduced-motion</c> respected.")} /></li><li>{t("Not yet verified: screen readers, real mobile devices, formal WCAG audit.")}</li></ul></Card>
    </>
  );
}
