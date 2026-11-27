"use client";
import { Button, BudgetBar, Card, Chip, DecisionBadge, EmptyState, ErrorNotice, Icon, KV, Notice, PageHeader, Skeleton, SourceBadge, Stat, Table } from "@/ui/kit";

const COLORS = [["canvas", "#07090c", "Mineral black: page background"], ["surface-1", "#0c1014", "Graphite: cards"], ["surface-2", "#11161b", "Raised / inputs"], ["surface-3", "#171d23", "Hover / skeleton"],
  ["line", "#1f272e", "Hairline border"], ["line-strong", "#2c3640", "Emphasis border"], ["fg", "#e9eef2", "Primary text"], ["fg-muted", "#a3afba", "Secondary text (≈ 8:1 on surface-1)"], ["fg-subtle", "#7b8793", "Tertiary text (≈ 5:1 on surface-1)"],
  ["accent", "#4c8dff", "Technology blue: actions, links"], ["allow", "#3ddc97", "Authorization / execution"], ["deny", "#ff6b6b", "Block"], ["review", "#ffb454", "Review"]];
export default function DesignSystem() {
  return (
    <>
      <PageHeader title="Design system v0.1" subtitle="Tokens and components used by the product. Dark-first. The final palette and logo are NOT approved yet (Q-27); this is a working proposal." />
      <Card title="Color tokens" className="mb-5"><ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{COLORS.map(([n, h, d]) => (<li key={n} className="flex items-center gap-2"><span aria-hidden className="h-8 w-8 shrink-0 rounded-md border border-line-strong" style={{ background: h }} /><div><div className="font-mono text-xs">{n}</div><div className="text-[11px] text-fg-subtle">{h} · {d}</div></div></li>))}</ul>
        <p className="mt-3 text-xs text-fg-muted">State colors are always paired with an icon and a text label (ALLOW ✓, DENY ✕, REVIEW ‖). Contrast ratios above are computed approximations, not an audit.</p></Card>
      <div className="mb-5 grid gap-5 md:grid-cols-2">
        <Card title="Typography"><div className="space-y-1.5"><div className="text-2xl font-semibold tracking-tight">Page title · 24/32 semibold</div><div className="text-lg font-semibold">Section title · 18</div><div className="text-sm">Body · 14/20 (system sans stack)</div><div className="text-xs text-fg-muted">Table / meta · 12</div><div className="text-[11px] uppercase tracking-[0.08em] text-fg-subtle">Overline · 11 caps</div><div className="font-mono text-xs text-fg-muted">mono · ids, digests, fingerprints</div></div></Card>
        <Card title="Spacing, radius, borders"><p className="text-sm text-fg-muted">4-px scale (Tailwind default): 1·2·3·4·6·8. Radii: 4 / 6 / 10. Borders are 1-px hairlines (<code className="font-mono">line</code>); emphasis uses <code className="font-mono">line-strong</code>. Surfaces differ by a few percent of lightness, not by shadow.</p></Card>
      </div>
      <Card title="Decision and source indicators" className="mb-5"><div className="flex flex-wrap items-center gap-2"><DecisionBadge decision="ALLOW" /><DecisionBadge decision="DENY" /><DecisionBadge decision="REVIEW" /><SourceBadge source="real_agent" /><SourceBadge source="deterministic_fallback" /><SourceBadge source="deterministic_scenario" /><SourceBadge source="human_authority" /><Chip tone="allow">ACTIVE</Chip><Chip tone="deny">REVOKED</Chip><Chip tone="review">EXPIRED</Chip><Chip tone="accent">delegated</Chip></div></Card>
      <div className="mb-5 grid gap-5 md:grid-cols-2">
        <Card title="Buttons"><div className="flex flex-wrap gap-2"><Button>Primary</Button><Button variant="secondary">Secondary</Button><Button variant="ghost">Ghost</Button><Button busy>Loading</Button><Button disabled>Disabled</Button></div></Card>
        <Card title="Identity and budget"><div className="mb-3 flex items-center gap-3"><span aria-hidden className="grid h-10 w-10 place-items-center rounded-md border border-accent/40 bg-accent-soft text-accent"><Icon.agent /></span><div><div className="font-semibold">Finance Agent</div><div className="font-mono text-xs text-fg-subtle">finance-llm</div></div></div><BudgetBar consumed={800000} cap={1000000} /><dl className="mt-2"><KV k="Scope">payments.transfer</KV></dl></Card>
      </div>
      <div className="mb-5 grid gap-5 md:grid-cols-3"><Stat label="Stat tile" value="R$ 8,000.00" hint="supporting text" /><Stat label="Allowed" value="2" tone="allow" /><Stat label="Blocked" value="1" tone="deny" /></div>
      <Card title="Table" className="mb-5"><Table head={["Agent", "Decision", "Amount"]}><tr><td className="px-3 py-2 font-mono">agent-a</td><td className="px-3 py-2"><DecisionBadge decision="ALLOW" size="sm" /></td><td className="px-3 py-2 tabular-nums">R$ 4,000,00</td></tr></Table></Card>
      <div className="mb-5 grid gap-5 md:grid-cols-3"><Card title="Loading"><Skeleton className="h-10" /></Card><Card title="Empty"><EmptyState title="Nothing here yet" hint="Explain what to do next." /></Card><Card title="Error / notice"><div className="space-y-2"><ErrorNotice>Request failed. Please try again.</ErrorNotice><Notice>Neutral informational notice.</Notice></div></Card></div>
      <Card title="Navigation, responsiveness, accessibility"><ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted"><li>Six sections: Command Center, PASSPORT, SENTINEL, Authority Flow, Authorization Center, Activity &amp; Logs. Sidebar on desktop; horizontal scroll nav on small screens.</li><li>Skip link, visible focus ring, semantic landmarks, table captions and scoped headers, <code className="font-mono">aria-live</code> on results, <code className="font-mono">prefers-reduced-motion</code> respected.</li><li>Not yet verified: screen readers, real mobile devices, formal WCAG audit.</li></ul></Card>
    </>
  );
}
