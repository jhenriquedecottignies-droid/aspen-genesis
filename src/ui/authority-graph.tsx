"use client";
/**
 * Authority graph (Order 016-D). Same SVG/CSS approach, lighter nodes, meaningful edges.
 * Colour carries meaning only: blue = authority travelling down the chain, green = budget consumed within the limit,
 * red = refused delegation / revoked mandate, amber = operations held for human review.
 * Props stay stable (rootId, mandates, events); `highlight` is optional and marks the path of the latest execution.
 * Clicking (or Enter on) a node opens a contextual inspector (L3: full mandate, fingerprint, scope, its events).
 */
import { useState } from "react";
import { tr, useT } from "@/i18n";
import type { Ev, Mandate } from "./session";
import { brl, Mono, REASON, time } from "./kit";
import { Drawer, Pill } from "./ds";

const NW = 200, NH = 88, DH = 64, HH = 44, HW = 168, GX = 28, GY = 70;
type N = { id: string; type: "human" | "mandate" | "denied"; m?: Mandate; ev?: Ev; ch: N[]; x: number; y: number; w: number; h: number };
export type GraphHighlight = { mandateIds: string[]; refused?: boolean };

function build(rootId: string, ms: Mandate[], evs: Ev[]): N | null {
  const root = ms.find((m) => m.id === rootId); if (!root) return null;
  const mk = (m: Mandate, seen: Set<string>): N => {
    seen.add(m.id);
    const kids = ms.filter((k) => k.parent_id === m.id && !seen.has(k.id)).map((k) => mk(k, seen));
    const denials = evs.filter((e) => e.kind === "delegation" && e.decision === "DENY" && e.mandate_id === m.id)
      .map((e): N => ({ id: "d" + e.id, type: "denied", ev: e, ch: [], x: 0, y: 0, w: NW, h: DH }));
    return { id: m.id, type: "mandate", m, ch: [...kids, ...denials], x: 0, y: 0, w: NW, h: NH };
  };
  return { id: "human", type: "human", ch: [mk(root, new Set())], x: 0, y: 0, w: HW, h: HH };
}
const rowY = (depth: number) => (depth === 0 ? 0 : HH + GY + (depth - 1) * (NH + GY));
function layout(n: N, depth = 0, left = 0): number {
  n.y = rowY(depth);
  if (!n.ch.length) { n.x = left + (NW + GX) / 2; return NW + GX; }
  let x = left; for (const c of n.ch) x += layout(c, depth + 1, x);
  const span = Math.max(x - left, NW + GX); n.x = (n.ch[0].x + n.ch[n.ch.length - 1].x) / 2; return span;
}
const flat = (n: N): N[] => [n, ...n.ch.flatMap(flat)];

export function AuthorityGraph({ rootId, mandates, events, highlight }: { rootId: string; mandates: Mandate[]; events: Ev[]; highlight?: GraphHighlight }) {
  const { t } = useT(); const [sel, setSel] = useState<string | null>(null);
  const tree = build(rootId, mandates, events); if (!tree) return null;
  const width = layout(tree); const nodes = flat(tree);
  const height = Math.max(...nodes.map((n) => n.y + n.h)) + 8;
  const edges = nodes.flatMap((p) => p.ch.map((c) => ({ p, c })));
  const count = (id: string, d: string) => events.filter((e) => e.kind === "action" && e.mandate_id === id && e.decision === d).length;
  const hl = highlight ? new Set(highlight.mandateIds) : null;
  const onPath = (n: N): boolean => !hl || (n.type === "human" ? true : n.type === "mandate" ? hl.has(n.id) : !!highlight?.refused);
  const selected = nodes.find((n) => n.id === sel) ?? null;
  const nMand = nodes.filter((n) => n.type === "mandate").length, nDen = nodes.filter((n) => n.type === "denied").length;
  return (
    <div>
      <div className="overflow-x-auto pb-2" tabIndex={0} role="region" aria-label={t("Authority tree (scrollable)")}>
        <div className="relative mx-auto" style={{ width, height }} role="group" aria-label={t("Authority tree: human authority, root mandate, delegated mandates, SENTINEL decisions per mandate and refused delegations")}>
          <svg width={width} height={height} className="absolute inset-0" aria-hidden>
            {edges.map(({ p, c }) => {
              const x1 = p.x, y1 = p.y + p.h, x2 = c.x, y2 = c.y, my = (y1 + y2) / 2;
              const denied = c.type === "denied", revoked = c.m?.revoked, active = onPath(c) && onPath(p) && !!hl;
              const stroke = denied ? "var(--color-deny)" : revoked ? "var(--color-deny)" : active ? "var(--color-accent)" : "var(--color-fg-subtle)";
              const label = denied ? tr("refused") : p.type === "human" ? tr("grants") : c.m ? `≤ ${brl(c.m.cap_cents)}` : "";
              return (
                <g key={p.id + c.id} opacity={hl && !active ? 0.35 : 1}>
                  <path d={`M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`} fill="none" stroke={stroke} strokeWidth={active ? 2.5 : 1.5} strokeDasharray={denied ? "5 4" : revoked ? "2 4" : undefined} />
                  <text x={(x1 + x2) / 2} y={my + 4} textAnchor="middle" fontSize="12" fill={denied || revoked ? "var(--color-deny)" : "var(--color-fg-muted)"} stroke="var(--color-canvas)" strokeWidth="4" paintOrder="stroke">{label}</text>
                </g>);
            })}
          </svg>
          {nodes.map((n) => {
            const st = { left: n.x - n.w / 2, top: n.y, width: n.w, height: n.h };
            const dim = !onPath(n) ? "opacity-50" : "";
            const ring = sel === n.id ? "ring-2 ring-accent" : hl && onPath(n) && n.type !== "human" ? "ring-1 ring-accent/70" : "";
            const base = `absolute flex flex-col justify-center rounded-lg border px-3 py-2 text-left text-xs transition hover:bg-surface-2 ${ring} ${dim}`;
            if (n.type === "human") return (
              <button key={n.id} type="button" style={st} onClick={() => setSel(n.id)} aria-label={t("Human authority: inspect")} className={`${base} items-center border-line-strong bg-surface-2`}>
                <span className="text-[13px] font-semibold">{t("Human authority")}</span><span className="text-xs text-fg-subtle">{t("origin of all authority")}</span></button>);
            if (n.type === "denied") return (
              <button key={n.id} type="button" style={st} onClick={() => setSel(n.id)} aria-label={t("Refused delegation: inspect")} className={`${base} border-dashed border-deny/60 bg-deny-soft`}>
                <span className="text-[13px] font-semibold text-deny">{t("Delegation refused")}</span>
                <span className="truncate text-xs text-fg-muted">{n.ev?.reason_code && REASON[n.ev.reason_code] ? t(REASON[n.ev.reason_code].label) : n.ev?.reason_code}</span></button>);
            const m = n.m!; const pct = m.cap_cents ? Math.min(100, (m.consumed_cents / m.cap_cents) * 100) : 0;
            const a = count(m.id, "ALLOW"), d = count(m.id, "DENY"), r = count(m.id, "REVIEW");
            const role = m.revoked ? <span className="text-deny">{t("REVOKED")}</span> : m.parent_id ? <span className="text-accent-fg">{t("DELEGATED")}</span> : <span className="text-fg-subtle">{t("ROOT")}</span>;
            return (
              <button key={n.id} type="button" style={st} onClick={() => setSel(n.id)} aria-label={t("Mandate of {agent}: inspect", { agent: m.agent_id })} className={`${base} ${m.revoked ? "border-deny/50 bg-deny-soft" : "border-line-strong bg-surface-1"}`}>
                <span className="flex items-center justify-between gap-2"><span className={`truncate font-mono text-[13px] font-semibold ${m.revoked ? "line-through decoration-deny/60" : ""}`}>{m.agent_id}</span><span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide">{role}</span></span>
                <span className="mt-2 block h-1 rounded-full bg-surface-3"><span className={`block h-1 rounded-full ${m.revoked ? "bg-fg-subtle" : "bg-allow"}`} style={{ width: `${pct}%` }} /></span>
                <span className="mt-1 flex justify-between tabular-nums text-fg-muted"><span>{t("{amount} used", { amount: brl(m.consumed_cents) })}</span><span>{t("cap {amount}", { amount: brl(m.cap_cents) })}</span></span>
                <span className="mt-1 flex gap-3 tabular-nums">{a + d + r === 0 ? <span className="text-fg-subtle">{t("no operations")}</span> : <><span className="text-allow">✓ {a}</span><span className="text-deny">✕ {d}</span><span className="text-review">‖ {r}</span></>}</span>
              </button>);
          })}
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-fg-subtle" aria-label={t("Legend")}>
        <li className="flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-5 bg-accent" />{t("Authority granted")}</li>
        <li className="flex items-center gap-1.5"><span aria-hidden className="h-1 w-5 rounded-full bg-allow" />{t("Budget consumed")}</li>
        <li className="flex items-center gap-1.5"><span aria-hidden className="w-5 border-t-2 border-dashed border-deny" />{t("Refused or revoked")}</li>
        <li className="text-fg-subtle">{t("{m} mandates · {d} refused delegations", { m: nMand, d: nDen })}</li>
      </ul>
      <Drawer open={!!selected} onClose={() => setSel(null)} title={selected ? inspectTitle(selected, t) : ""} subtitle={t("Inspect")}>
        {selected && <Inspector n={selected} events={events} />}
      </Drawer>
    </div>);
}

function inspectTitle(n: N, t: (k: string, v?: Record<string, string | number>) => string): string {
  return n.type === "human" ? t("Human authority") : n.type === "denied" ? t("Delegation refused") : n.m!.agent_id;
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="flex justify-between gap-4 border-b border-line py-2 text-sm last:border-0"><dt className="text-fg-subtle">{k}</dt><dd className="min-w-0 text-right text-fg-muted">{children}</dd></div>;
}

function Inspector({ n, events }: { n: N; events: Ev[] }) {
  const { t } = useT();
  if (n.type === "human") return <p className="text-sm leading-relaxed text-fg-muted">{t("Original source of all authority. In this demo: the session holder.")}</p>;
  if (n.type === "denied") {
    const e = n.ev!; const r = e.reason_code ? REASON[e.reason_code] : undefined;
    return (
      <div className="space-y-4">
        <Pill tone="deny">{t("Delegation refused")}</Pill>
        <p className="text-sm text-fg-muted">{t("A child can never exceed its parent: refused by PASSPORT.")}</p>
        <dl><Row k={t("Reason")}>{r ? t(r.label) : e.reason_code ?? "—"}</Row>{r && <Row k={t("Rule")}>{t(r.rule)}</Row>}<Row k={t("Reason code")}><Mono>{e.reason_code ?? "—"}</Mono></Row>{e.amount_cents != null && <Row k={t("Amount asked")}>{brl(e.amount_cents)}</Row>}<Row k={t("Event")}>#{e.id} · {time(e.ts)}</Row></dl>
      </div>);
  }
  const m = n.m!; const mine = events.filter((e) => e.mandate_id === m.id).slice(-8).reverse();
  return (
    <div className="space-y-5">
      <Pill tone={m.revoked ? "deny" : m.parent_id ? "accent" : "neutral"}>{m.revoked ? t("REVOKED") : m.parent_id ? t("DELEGATED") : t("ROOT")}</Pill>
      <dl>
        {m.label && <Row k={t("Label")}>{m.label}</Row>}
        <Row k={t("Cap")}>{brl(m.cap_cents)}</Row><Row k={t("Used")}>{brl(m.consumed_cents)}</Row><Row k={t("Remaining")}>{brl(Math.max(0, m.cap_cents - m.consumed_cents))}</Row>
        <Row k={t("Per transaction")}>{brl(m.per_tx_cents)}</Row><Row k={t("Review above")}>{brl(m.review_above_cents)}</Row>
        <Row k={t("Expires")}>{new Date(m.expires_at).toLocaleString()}</Row>
        <Row k={t("Tools")}><Mono>{m.tools.join(", ") || "—"}</Mono></Row>
        <Row k={t("Beneficiaries")}><Mono>{m.recipients.join(", ") || "—"}</Mono></Row>
        <Row k={t("Mandate id")}><Mono>{m.id}</Mono></Row><Row k={t("Fingerprint")}><Mono>{m.fingerprint}</Mono></Row><Row k={t("Algorithm")}><Mono>{m.alg}</Mono></Row>
        {m.parent_id && <Row k={t("Parent mandate")}><Mono>{m.parent_id}</Mono></Row>}
      </dl>
      <div><h3 className="mb-2 text-sm font-semibold">{t("Latest events of this mandate")}</h3>
        {mine.length === 0 ? <p className="text-sm text-fg-subtle">{t("No events recorded for this mandate.")}</p> :
          <ul className="space-y-1.5 text-sm">{mine.map((e) => <li key={e.id} className="flex flex-wrap gap-x-2 text-fg-muted"><span className="tabular-nums text-fg-subtle">{time(e.ts)}</span><span>{t(e.kind)}</span>{e.decision && <span className={e.decision === "ALLOW" ? "text-allow" : e.decision === "DENY" ? "text-deny" : "text-review"}>{e.decision}</span>}{e.amount_cents != null && <span className="tabular-nums">{brl(e.amount_cents)}</span>}<span className="text-fg-subtle">{e.reason_code && REASON[e.reason_code] ? t(REASON[e.reason_code].label) : ""}</span></li>)}</ul>}</div>
    </div>);
}
