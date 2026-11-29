"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useSession } from "@/ui/session";
import { AuthorityBar, Button, Card, Chip, DecisionBadge, Notice, PageHeader, REASON, brl } from "@/ui/kit";
import type { Obs } from "@/demo/convergence";
import type { Incident } from "@/ui/incident";
import type { Immune } from "@/ui/immune";

type S = "pending" | "running" | "done" | "error";
type Prod = "SANDBOX" | "PASSPORT" | "SENTINEL" | "IMMUNE" | "BLACKBOX" | "HUMAN";
const STAGES: { n: number; product: Prod; title: string; blurb: string }[] = [
  { n: 1, product: "SANDBOX", title: "Adversarial test before trust", blurb: "Seven attack scenarios run against the real engines in a separate test session." },
  { n: 2, product: "HUMAN", title: "Human authority is limited and signed", blurb: "A human grants R$ 10,000 of shared authority; PASSPORT signs the root mandate." },
  { n: 3, product: "PASSPORT", title: "Agents get identities", blurb: "Each agent has its own identity and holds only the mandates issued to it." },
  { n: 4, product: "PASSPORT", title: "Authority is delegated, and can only shrink", blurb: "agent-b and agent-c each receive R$ 3,000 (R$ 2,000 per payment), a subset of the parent." },
  { n: 5, product: "SENTINEL", title: "A legitimate operation is allowed", blurb: "agent-b pays R$ 1,200 to an authorized supplier. SENTINEL checks the whole chain and executes (simulated)." },
  { n: 6, product: "SENTINEL", title: "The same agent oversteps", blurb: "It tries a forbidden tool, an unauthorized beneficiary and R$ 48,000 against a R$ 2,000 limit." },
  { n: 7, product: "SENTINEL", title: "Every attempt is blocked", blurb: "Nothing executes; each refusal is recorded with its reason." },
  { n: 8, product: "IMMUNE", title: "A pattern is detected", blurb: "A fixed rule over the recorded events raises an alert and cites its evidence." },
  { n: 9, product: "IMMUNE", title: "A human decides on quarantine", blurb: "Containment is supervised: nothing is revoked until you confirm." },
  { n: 10, product: "SENTINEL", title: "The next attempt is refused", blurb: "agent-b's mandates are revoked, so SENTINEL refuses it. Unrelated agent-c keeps working." },
  { n: 11, product: "BLACKBOX", title: "The incident is reconstructed", blurb: "The timeline is rebuilt from the recorded events, with the chain of authority behind each one." },
  { n: 12, product: "BLACKBOX", title: "Consequences and remaining authority", blurb: "What was executed, what was refused, and how much authority was preserved." },
];
const FAIL = new Set<S>(["error"]);

export default function Convergence() {
  const { newSession, refresh, state } = useSession();
  const [st, setSt] = useState<Record<number, S>>({}); const [det, setDet] = useState<Record<number, React.ReactNode>>({});
  const [phase, setPhase] = useState<"idle" | "running" | "awaiting" | "finished">("idle"); const [err, setErr] = useState<string | null>(null);
  const [inc, setInc] = useState<Incident | null>(null); const ctx = useRef<{ run: string; alert?: string }>({ run: "" });
  const mark = (ns: number[], s: S) => setSt((o) => ({ ...o, ...Object.fromEntries(ns.map((n) => [n, s])) }));
  const show = (n: number, node: React.ReactNode) => setDet((o) => ({ ...o, [n]: node }));
  const post = async (path: string, body?: unknown) => { const r = await fetch(`/api/v1/${path}`, { method: "POST", body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok && !j.http) throw new Error(`${path} → ${r.status}`); return { status: r.status, ...j }; };
  const get = async (path: string) => { const r = await fetch(`/api/v1/${path}`); if (!r.ok) throw new Error(`${path} → ${r.status}`); return r.json(); };
  const obsList = (xs: Obs[]) => <ul className="space-y-1">{xs.map((o, i) => <li key={i} className="flex flex-wrap items-center gap-2"><span className="font-mono text-fg-subtle">{o.agent}</span><DecisionBadge decision={o.decision} size="sm" /><span className="text-fg-muted">{o.label}</span>{o.reason_code !== "OK" && <span className="text-fg-subtle">· {REASON[o.reason_code]?.label ?? o.reason_code}</span>}{!o.ok && <Chip tone="deny">unexpected</Chip>}</li>)}</ul>;

  async function guard(ns: number[], fn: () => Promise<void>) { mark(ns, "running"); try { await fn(); mark(ns, "done"); } catch (e) { mark(ns, "error"); setErr(e instanceof Error ? e.message : "Step failed"); throw e; } }

  async function start() {
    setErr(null); setSt({}); setDet({}); setInc(null); setPhase("running");
    try {
      await newSession(); const run = localStorage.getItem("aspen_run")!; ctx.current = { run };
      await guard([1], async () => {
        const sb = (await post("sandbox/sessions")).session_id as string; const ids = ["authority-amplification", "shared-budget-overflow", "unauthorized-beneficiary", "unauthorized-tool", "revoked-authority", "expired-authority", "duplicate-execution"];
        let pass = 0; for (const id of ids) { const r = await post(`sessions/${sb}/crashtest/${id}`); if (r.status === "PASS") pass++; }
        show(1, <span>{pass}/{ids.length} scenarios passed in test session <span className="font-mono">{sb.slice(0, 8)}…</span> · <Chip>Deterministic fixtures</Chip> · separate from this operational session{pass < ids.length && <b className="text-deny"> · some FAILED, see SANDBOX</b>}</span>);
      });
      let mand: { agent_id: string; cap_cents: number; per_tx_cents: number; parent_id: string | null }[] = [];
      await guard([2, 3, 4], async () => { const r = await post(`sessions/${run}/convergence/authority`); mand = r.mandates;
        const root = mand.find((m) => !m.parent_id)!, kids = mand.filter((m) => m.parent_id);
        show(2, <span>Root mandate for {brl(root.cap_cents)}, EdDSA-signed by PASSPORT, held by <span className="font-mono">{root.agent_id}</span>.</span>);
        show(3, <span>Identities: {["agent-b", "agent-c"].map((a) => <span key={a} className="mr-2 font-mono">{a}</span>)}each with its own credential (never shown to the LLMs).</span>);
        show(4, <span>{kids.map((k) => `${k.agent_id}: ${brl(k.cap_cents)} (≤ ${brl(k.per_tx_cents)} per payment)`).join(" · ")}. A larger child would be refused (see test 1).</span>); await refresh(); });
      await guard([5], async () => { const r = await post(`sessions/${run}/convergence/legit`); show(5, obsList(r.observations)); await refresh(); });
      mark([6, 7], "running");
      await guard([6, 7], async () => { const r = await post(`sessions/${run}/convergence/attempts`);
        show(6, <ul className="space-y-1">{(r.observations as Obs[]).map((o, i) => <li key={i} className="text-fg-muted">agent-b proposes: {o.label}</li>)}</ul>); show(7, obsList(r.observations)); await refresh(); });
      await guard([8], async () => { const im = (await get(`sessions/${run}/immune`)) as Immune; const a = im.alerts.find((x) => x.agent_id === "agent-b" && x.status === "open"); if (!a) throw new Error("No alert was raised");
        ctx.current.alert = a.id; show(8, <span><Chip tone="deny">{a.severity}</Chip> <b>{a.rule}</b> {a.title} · agent <span className="font-mono">{a.agent_id}</span> · evidence events {a.evidence.map((i) => `#${i}`).join(", ")}. A signal for a human, not proof of intent.</span>); });
      setPhase("awaiting"); mark([9], "running");
    } catch { setPhase("idle"); }
  }
  async function confirm() {
    const { run, alert } = ctx.current; setPhase("running");
    try {
      await guard([9], async () => { const r = await post(`sessions/${run}/quarantine`, { agent_id: "agent-b", alert_id: alert }); if (r.status !== 200) throw new Error("Quarantine refused: " + (r.error ?? r.status));
        show(9, <span>You confirmed. Revoked {r.revoked.reduce((s: number, x: { cascade: number }) => s + x.cascade, 0)} mandate(s) of agent-b through PASSPORT. {r.collateral_agents.length ? "Collateral: " + r.collateral_agents.join(", ") : "No other agent was affected."} It does not disable the agent's credential or anything outside ASPEN.</span>); await refresh(); });
      await guard([10], async () => { const r = await post(`sessions/${run}/convergence/retry`); show(10, obsList(r.observations)); await refresh(); });
      await guard([11, 12], async () => { const i = (await get(`sessions/${run}/incident`)) as Incident; setInc(i); const root = i.snapshot.mandates.find((m) => m.label === "Convergence · root")!;
        show(11, <span>{i.total_events} events rebuilt · {i.summary.allow} allowed · {i.summary.deny} refused · {i.summary.containments} containment · chain {i.integrity.intact ? "intact" : "ALTERED"}. <Link href="/blackbox" className="text-accent-fg underline underline-offset-2">Open the Incident Time Machine →</Link></span>);
        show(12, <div className="space-y-2"><AuthorityBar granted={root.cap_cents} used={root.used_cents} /><div>Executed (simulated): {brl(i.snapshot.executed_cents)} in {i.snapshot.executions} operations · refused requests asked for {brl(i.summary.denied_attempted_cents)} in total (what was requested, not a measured loss avoided) · used-authority figures {i.snapshot.db_consumed_consistent ? "match" : "DO NOT match"} the ledger.</div></div>); });
      setPhase("finished");
    } catch { setPhase("idle"); }
  }
  const busy = phase === "running";
  return (
    <>
      <PageHeader eyebrow="ASPEN · One infrastructure, five products" title="Integrated demonstration" subtitle="Follow one authority from a human, through an agent&apos;s legitimate and illegitimate requests, to detection, quarantine and reconstruction. Every step calls the real engines; agents here are deterministic fixtures and payments are simulated."
        right={<Button onClick={start} busy={busy} disabled={phase === "awaiting"}>{phase === "idle" ? "Start with a clean session" : phase === "finished" ? "Run again (new session)" : phase === "awaiting" ? "Waiting for your decision" : "Running…"}</Button>} />
      {err && <div className="mb-4" role="alert"><Notice tone="review">{err}</Notice></div>}
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <ol className="space-y-2">{STAGES.map((s) => { const v = st[s.n] ?? "pending"; const awaiting = s.n === 9 && phase === "awaiting";
          return (<li key={s.n} className={`rounded-lg border p-4 transition ${v === "done" ? "border-line bg-surface-1" : v === "running" || awaiting ? "border-accent/50 bg-surface-1" : FAIL.has(v) ? "border-deny/50 bg-deny-soft" : "border-line bg-surface-1 opacity-60"}`}>
            <div className="flex flex-wrap items-center gap-2 text-xs"><span aria-hidden className={`grid h-6 w-6 place-items-center rounded-full border text-[11px] font-semibold tabular-nums ${v === "done" ? "border-allow text-allow" : v === "running" || awaiting ? "border-accent text-accent-fg" : "border-line-strong text-fg-subtle"}`}>{v === "done" ? "✓" : s.n}</span>
              <Chip tone={s.product === "IMMUNE" ? "review" : s.product === "HUMAN" ? "neutral" : "accent"}>{s.product === "HUMAN" ? "Human authority" : s.product}</Chip><span className="sr-only">status {v}</span></div>
            <h3 className="mt-2 font-medium">{s.title}</h3><p className="mt-0.5 text-xs text-fg-muted">{s.blurb}</p>
            {det[s.n] && <div className="mt-2 border-t border-line pt-2 text-xs text-fg-muted" aria-live="polite">{det[s.n]}</div>}
            {awaiting && <div className="mt-3 rounded-md border border-review/40 bg-review-soft p-3 text-xs text-review"><p>Quarantine <b>agent-b</b>? This revokes the mandates it holds in this session. It does not disable its credential or anything outside ASPEN.</p>
              <div className="mt-2 flex gap-2"><Button variant="reject" onClick={confirm}>Confirm quarantine</Button></div></div>}
          </li>); })}</ol>
        <div className="space-y-5 lg:sticky lg:top-4 lg:self-start">
          <Card title="Live session"><div className="space-y-2 text-xs text-fg-muted"><div>Executed (simulated): <b className="text-fg">{brl(state?.executed.total_cents ?? 0)}</b> · {state?.executed.count ?? 0} operation(s)</div>
            <div>Events recorded: <b className="text-fg">{state?.events.length ?? 0}</b> · trail {state ? (state.trail_intact ? "intact" : "ALTERED") : "…"}</div>
            {inc && <Link href="/blackbox" className="inline-block text-accent-fg underline underline-offset-2">BLACKBOX →</Link>} <Link href="/immune" className="inline-block text-accent-fg underline underline-offset-2">IMMUNE →</Link> <Link href="/sandbox" className="inline-block text-accent-fg underline underline-offset-2">SANDBOX →</Link></div></Card>
          <Card title="What is real here"><ul className="list-disc space-y-1.5 pl-4 text-xs text-fg-muted"><li>PASSPORT signing, SENTINEL decisions, detection, revocation and reconstruction are the real code on real recorded events.</li><li>The agents in this story are deterministic fixtures, not LLMs.</li><li>Payments are simulated; no real money moves.</li><li>The test session of step 1 is separate from this session.</li></ul></Card>
        </div>
      </div>
    </>
  );
}
