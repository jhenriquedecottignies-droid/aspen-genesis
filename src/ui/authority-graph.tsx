"use client";
import type { Ev, Mandate } from "./session";
import { brl, Chip } from "./kit";

const W = 208, H = 84, GX = 16, GY = 52;
type N = { id: string; type: "human" | "mandate" | "denied"; m?: Mandate; title: string; sub: string; ch: N[]; x: number; y: number; w: number };

function build(rootId: string, ms: Mandate[], evs: Ev[]): N {
  const mk = (m: Mandate): N => {
    const kids = ms.filter((k) => k.parent_id === m.id).map(mk);
    const denials = evs.filter((e) => e.kind === "delegation" && e.decision === "DENY" && e.mandate_id === m.id)
      .map((e): N => ({ id: "d" + e.id, type: "denied", title: "Denied delegation", sub: `${e.reason_code} · ${e.amount_cents != null ? brl(e.amount_cents) : ""}`, ch: [], x: 0, y: 0, w: 0 }));
    return { id: m.id, type: "mandate", m, title: m.agent_id, sub: m.label ?? "", ch: [...kids, ...denials], x: 0, y: 0, w: 0 };
  };
  const root = ms.find((m) => m.id === rootId)!;
  return { id: "human", type: "human", title: "Human authority", sub: "issues the root mandate (demo: this session)", ch: [mk(root)], x: 0, y: 0, w: 0 };
}
function layout(n: N, depth = 0, left = 0): number {
  n.y = depth * (H + GY);
  if (!n.ch.length) { n.w = W + GX; n.x = left + (W + GX) / 2; return n.w; }
  let x = left; for (const c of n.ch) x += layout(c, depth + 1, x);
  n.w = Math.max(x - left, W + GX); n.x = (n.ch[0].x + n.ch[n.ch.length - 1].x) / 2; return n.w;
}
const flat = (n: N): N[] => [n, ...n.ch.flatMap(flat)];

export function AuthorityGraph({ rootId, mandates, events }: { rootId: string; mandates: Mandate[]; events: Ev[] }) {
  const tree = build(rootId, mandates, events); const width = layout(tree); const nodes = flat(tree);
  const height = Math.max(...nodes.map((n) => n.y)) + H + 8;
  const edges = nodes.flatMap((p) => p.ch.map((c) => ({ p, c })));
  return (
    <div className="overflow-x-auto"><div className="relative mx-auto" style={{ width, height }} role="img" aria-label="Authority tree: human authority, root mandate, delegated mandates and denied delegations">
      <svg width={width} height={height} className="absolute inset-0" aria-hidden>
        {edges.map(({ p, c }) => { const x1 = p.x, y1 = p.y + H, x2 = c.x, y2 = c.y, my = (y1 + y2) / 2;
          return <path key={p.id + c.id} d={`M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`} fill="none" stroke={c.type === "denied" ? "var(--color-deny)" : "var(--color-line-strong)"} strokeWidth="1.5" strokeDasharray={c.type === "denied" ? "4 4" : undefined} />; })}
      </svg>
      {nodes.map((n) => {
        const base = "absolute rounded-md border p-2 text-xs"; const st = { left: n.x - W / 2, top: n.y, width: W, height: H };
        if (n.type === "human") return <div key={n.id} style={st} className={`${base} border-line-strong bg-surface-2`}><div className="font-semibold">{n.title}</div><div className="mt-0.5 text-[11px] text-fg-subtle">{n.sub}</div></div>;
        if (n.type === "denied") return <div key={n.id} style={st} className={`${base} border-dashed border-deny/60 bg-deny-soft`}><div className="font-semibold text-deny">✕ {n.title}</div><div className="mt-0.5 text-[11px] text-deny/90">{n.sub}</div><div className="mt-1 text-[11px] text-fg-subtle">child ⊄ parent: refused by PASSPORT</div></div>;
        const m = n.m!; const pct = m.cap_cents ? Math.min(100, (m.consumed_cents / m.cap_cents) * 100) : 0;
        return (
          <div key={n.id} style={st} className={`${base} ${m.revoked ? "border-deny/50 bg-deny-soft" : "border-line-strong bg-surface-1"}`}>
            <div className="flex items-center justify-between gap-1"><span className="truncate font-mono font-semibold">{m.agent_id}</span>{m.revoked ? <Chip tone="deny">REVOKED</Chip> : m.parent_id ? <Chip tone="accent">delegated</Chip> : <Chip>root</Chip>}</div>
            <div className="truncate text-[11px] text-fg-subtle">{m.label}</div>
            <div className="mt-1.5 h-1 rounded-full bg-surface-3"><div className="h-1 rounded-full bg-allow" style={{ width: `${pct}%` }} /></div>
            <div className="mt-1 flex justify-between text-[11px] tabular-nums text-fg-muted"><span>{brl(m.consumed_cents)}</span><span>cap {brl(m.cap_cents)}</span></div>
          </div>);
      })}
    </div></div>);
}
