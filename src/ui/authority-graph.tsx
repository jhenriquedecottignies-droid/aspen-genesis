"use client";
import { tr, useT } from "@/i18n";
import type { Ev, Mandate } from "./session";
import { brl, Chip, Icon } from "./kit";

const W = 236, H = 148, GX = 20, GY = 44;
type N = { id: string; type: "human" | "mandate" | "denied"; m?: Mandate; title: string; sub: string; ch: N[]; x: number; y: number; w: number; h: number };

function build(rootId: string, ms: Mandate[], evs: Ev[]): N {
  const mk = (m: Mandate): N => {
    const kids = ms.filter((k) => k.parent_id === m.id).map(mk);
    const denials = evs.filter((e) => e.kind === "delegation" && e.decision === "DENY" && e.mandate_id === m.id)
      .map((e): N => ({ id: "d" + e.id, type: "denied", title: tr("Delegation refused"), sub: `${e.reason_code}${e.amount_cents != null ? " · " + tr("asked {amount}", { amount: brl(e.amount_cents) }) : ""}`, ch: [], x: 0, y: 0, w: 0, h: 96 }));
    return { id: m.id, type: "mandate", m, title: m.agent_id, sub: m.label ?? "", ch: [...kids, ...denials], x: 0, y: 0, w: 0, h: H };
  };
  const root = ms.find((m) => m.id === rootId)!;
  return { id: "human", type: "human", title: tr("Human authority"), sub: tr("Original source of all authority. In this demo: the session holder."), ch: [mk(root)], x: 0, y: 0, w: 0, h: 84 };
}
function layout(n: N, depth = 0, left = 0): number {
  n.y = depth * (H + GY);
  if (!n.ch.length) { n.w = W + GX; n.x = left + (W + GX) / 2; return n.w; }
  let x = left; for (const c of n.ch) x += layout(c, depth + 1, x);
  n.w = Math.max(x - left, W + GX); n.x = (n.ch[0].x + n.ch[n.ch.length - 1].x) / 2; return n.w;
}
const flat = (n: N): N[] => [n, ...n.ch.flatMap(flat)];

export function AuthorityGraph({ rootId, mandates, events }: { rootId: string; mandates: Mandate[]; events: Ev[] }) {
  const { t } = useT(); const tree = build(rootId, mandates, events); const width = layout(tree); const nodes = flat(tree);
  const height = Math.max(...nodes.map((n) => n.y + n.h)) + 8;
  const edges = nodes.flatMap((p) => p.ch.map((c) => ({ p, c })));
  const dec = (id: string, d: string) => events.filter((e) => e.kind === "action" && e.mandate_id === id && e.decision === d).length;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("Authority tree (scrollable)")}><div className="relative mx-auto" style={{ width, height }} role="img" aria-label={t("Authority tree: human authority, root mandate, delegated mandates, SENTINEL decisions per mandate and refused delegations")}>
      <svg width={width} height={height} className="absolute inset-0" aria-hidden>
        {edges.map(({ p, c }) => { const x1 = p.x, y1 = p.y + p.h, x2 = c.x, y2 = c.y, my = (y1 + y2) / 2;
          return <path key={p.id + c.id} d={`M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`} fill="none" stroke={c.type === "denied" ? "var(--color-deny)" : "var(--color-fg-subtle)"} strokeWidth="1.5" strokeDasharray={c.type === "denied" ? "4 4" : undefined} />; })}
      </svg>
      {nodes.map((n) => {
        const base = "absolute rounded-md border p-3 text-xs"; const st = { left: n.x - W / 2, top: n.y, width: W, height: n.h };
        if (n.type === "human") return <div key={n.id} style={st} className={`${base} border-fg/30 bg-surface-2`}><div className="eyebrow flex items-center gap-1.5 text-fg"><Icon.user />{n.title}</div><div className="mt-1.5 text-[11px] leading-snug text-fg-muted">{n.sub}</div></div>;
        if (n.type === "denied") return <div key={n.id} style={st} className={`${base} border-dashed border-deny/60 bg-deny-soft`}><div className="eyebrow flex items-center gap-1.5 text-deny"><Icon.x />{n.title}</div><div className="mt-1.5 break-words text-[11px] text-deny">{n.sub}</div><div className="mt-1.5 text-[11px] text-fg-muted">{t("A child can never exceed its parent: refused by PASSPORT.")}</div></div>;
        const m = n.m!; const pct = m.cap_cents ? Math.min(100, (m.consumed_cents / m.cap_cents) * 100) : 0; const a = dec(m.id, "ALLOW"), d = dec(m.id, "DENY"), r = dec(m.id, "REVIEW");
        return (
          <div key={n.id} style={st} className={`${base} ${m.revoked ? "border-deny/50 bg-deny-soft" : "border-line-strong bg-surface-1"}`}>
            <div className="flex items-center justify-between gap-1"><span className="truncate font-mono text-[13px] font-semibold">{m.agent_id}</span>{m.revoked ? <Chip tone="deny">{t("REVOKED")}</Chip> : m.parent_id ? <Chip tone="accent">{t("DELEGATED")}</Chip> : <Chip>{t("ROOT")}</Chip>}</div>
            <div className="mt-0.5 truncate text-[11px] text-fg-subtle" title={m.label ?? ""}>{m.label}</div>
            <div className="mt-1.5 truncate text-[11px] text-fg-muted">{t("{amount} per tx", { amount: brl(m.per_tx_cents) })} · {t(m.recipients.length === 1 ? "{n} beneficiary" : "{n} beneficiaries", { n: m.recipients.length })}</div>
            <div className="mt-2 h-1 rounded-full bg-surface-3"><div className="h-1 rounded-full bg-allow" style={{ width: `${pct}%` }} /></div>
            <div className="mt-1 flex justify-between text-[11px] tabular-nums text-fg-muted"><span>{t("{amount} used", { amount: brl(m.consumed_cents) })}</span><span>{t("cap {amount}", { amount: brl(m.cap_cents) })}</span></div>
            <div className="mt-2 flex items-center justify-between border-t border-line pt-1.5 text-[11px] tabular-nums"><span className="text-fg-subtle">SENTINEL</span><span className="flex gap-2"><span className="text-allow">✓ {a}</span><span className="text-deny">✕ {d}</span><span className="text-review">‖ {r}</span></span></div>
          </div>);
      })}
    </div></div>);
}
