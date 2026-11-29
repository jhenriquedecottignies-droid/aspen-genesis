"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/ui/session";
import { ContainmentMap } from "@/ui/containment";
import { classify, networkProblem, type Problem } from "@/ui/errors";
import { maskId } from "@/ui/mask";
import { AuthorityBar, Button, Card, Chip, DecisionBadge, Figure, Figures, PageHeader, REASON, brl } from "@/ui/kit";
import type { Obs } from "@/demo/convergence";
import type { Incident } from "@/ui/incident";
import type { Immune } from "@/ui/immune";

type S = "pending" | "running" | "done" | "error";
type Prod = "SANDBOX" | "PASSPORT" | "SENTINEL" | "IMMUNE" | "BLACKBOX" | "HUMAN";
const ROLE: Record<string, string> = { SANDBOX: "tests attacks before trust", PASSPORT: "issues and limits authority", SENTINEL: "decides every action", IMMUNE: "detects patterns, a human contains", BLACKBOX: "reconstructs from evidence" };
const STAGES: { n: number; product: Prod; title: string; blurb: string; tag: string }[] = [
  { n: 1, product: "SANDBOX", title: "Adversarial test before trust", blurb: "Seven attack scenarios run against the real engines in a separate test session.", tag: "Deterministic fixtures" },
  { n: 2, product: "HUMAN", title: "Human authority is limited and signed", blurb: "A human grants R$ 10,000 of shared authority; PASSPORT signs the root mandate.", tag: "Real engine" },
  { n: 3, product: "PASSPORT", title: "Agents get identities", blurb: "Each agent has its own identity and holds only the mandates issued to it.", tag: "Real engine" },
  { n: 4, product: "PASSPORT", title: "Authority is delegated, and can only shrink", blurb: "agent-b and agent-c each receive R$ 3,000 (R$ 2,000 per payment), a subset of the parent.", tag: "Real engine" },
  { n: 5, product: "SENTINEL", title: "A legitimate operation is allowed", blurb: "agent-b pays R$ 1,200 to an authorized supplier. SENTINEL checks the whole chain and executes (simulated).", tag: "Fixture agent · simulated payment" },
  { n: 6, product: "SENTINEL", title: "The same agent oversteps", blurb: "It tries a forbidden tool, an unauthorized beneficiary and R$ 48,000 against a R$ 2,000 limit.", tag: "Fixture agent" },
  { n: 7, product: "SENTINEL", title: "Every attempt is blocked", blurb: "Nothing executes; each refusal is recorded with its reason.", tag: "Real engine" },
  { n: 8, product: "IMMUNE", title: "A pattern is detected", blurb: "A fixed rule over the recorded events raises an alert and cites its evidence.", tag: "Fixed rules" },
  { n: 9, product: "IMMUNE", title: "A human decides on quarantine", blurb: "Containment is supervised: nothing is revoked until you confirm.", tag: "Your decision" },
  { n: 10, product: "SENTINEL", title: "The next attempt is refused", blurb: "agent-b's mandates are revoked, so SENTINEL refuses it. Unrelated agent-c keeps working.", tag: "Fixture agent · simulated payment" },
  { n: 11, product: "BLACKBOX", title: "The incident is reconstructed", blurb: "The timeline is rebuilt from the recorded events, with the chain of authority behind each one.", tag: "Recorded evidence" },
  { n: 12, product: "BLACKBOX", title: "Consequences and remaining authority", blurb: "What was executed, what was refused, and how much authority was preserved.", tag: "Recorded evidence" },
];
class StepError extends Error { constructor(public problem: Problem) { super(problem.title); } }

export default function Convergence() {
  const { newSession, refresh, state } = useSession();
  const [st, setSt] = useState<Record<number, S>>({}); const [det, setDet] = useState<Record<number, React.ReactNode>>({});
  const [phase, setPhase] = useState<"idle" | "confirm-switch" | "running" | "awaiting" | "failed" | "finished">("idle");
  const [problem, setProblem] = useState<Problem | null>(null); const [failedAt, setFailedAt] = useState<number | null>(null);
  const [inc, setInc] = useState<Incident | null>(null); const [qdone, setQdone] = useState<{ events: number[]; revoked: number } | null>(null);
  const ctx = useRef<{ run: string; alert?: string; sb?: string; q?: { events: number[]; revoked: number } }>({ run: "" }); const refs = useRef<Record<number, HTMLLIElement | null>>({});
  const mark = (ns: number[], s: S) => setSt((o) => ({ ...o, ...Object.fromEntries(ns.map((n) => [n, s])) }));
  const show = (n: number, node: React.ReactNode) => setDet((o) => ({ ...o, [n]: node }));
  const J = { "content-type": "application/json" };
  const post = async (path: string, body?: unknown) => {
    let r: Response; try { r = await fetch(`/api/v1/${path}`, { method: "POST", headers: body ? J : undefined, body: body ? JSON.stringify(body) : undefined }); } catch { throw new StepError(networkProblem()); }
    const j = await r.json().catch(() => ({})); if (!r.ok && !j.http && !j.error) throw new StepError(classify(r.status, j)); return { status: r.status, ...j };
  };
  const get = async (path: string) => { let r: Response; try { r = await fetch(`/api/v1/${path}`); } catch { throw new StepError(networkProblem()); } if (!r.ok) throw new StepError(classify(r.status, await r.json().catch(() => null))); return r.json(); };
  const obsList = (xs: Obs[]) => <ul className="space-y-1">{xs.map((o, i) => <li key={i} className="flex flex-wrap items-center gap-2"><span className="font-mono text-fg-subtle">{o.agent}</span><DecisionBadge decision={o.decision} size="sm" /><span className="text-fg-muted">{o.label}</span>{o.reason_code !== "OK" && <span className="text-fg-subtle">· {REASON[o.reason_code]?.label ?? o.reason_code}</span>}{!o.ok && <Chip tone="deny">unexpected</Chip>}</li>)}</ul>;

  // Each unit is a real call. A failure stops here, names the problem and can be retried from the same step.
  const units: { ns: number[]; run: () => Promise<void> }[] = [
    { ns: [1], run: async () => { const sb = (await post("sandbox/sessions")).session_id as string; ctx.current.sb = sb;
        const ids = ["authority-amplification", "shared-budget-overflow", "unauthorized-beneficiary", "unauthorized-tool", "revoked-authority", "expired-authority", "duplicate-execution"];
        let pass = 0; for (const id of ids) { const r = await post(`sessions/${sb}/crashtest/${id}`); if (r.status === "PASS") pass++; }
        show(1, <span>{pass}/{ids.length} scenarios passed in <span className="font-mono">{maskId(sb)}</span>, separate from this operational session.{pass < ids.length && <b className="text-deny"> Some FAILED; see SANDBOX.</b>}</span>); } },
    { ns: [2, 3, 4], run: async () => { const run = ctx.current.run; const r = await post(`sessions/${run}/convergence/authority`); const mand = r.mandates as { agent_id: string; cap_cents: number; per_tx_cents: number; parent_id: string | null }[];
        const root = mand.find((m) => !m.parent_id)!, kids = mand.filter((m) => m.parent_id);
        show(2, <span>Root mandate for {brl(root.cap_cents)}, EdDSA-signed by PASSPORT, held by <span className="font-mono">{root.agent_id}</span>.</span>);
        show(3, <span>Identities: {["agent-b", "agent-c"].map((a) => <span key={a} className="mr-2 font-mono">{a}</span>)}each with its own credential (never shown to the LLMs).</span>);
        show(4, <span>{kids.map((k) => `${k.agent_id}: ${brl(k.cap_cents)} (≤ ${brl(k.per_tx_cents)} per payment)`).join(" · ")}. A larger child would be refused (see test 1).</span>); await refresh(run); } },
    { ns: [5], run: async () => { const run = ctx.current.run; const r = await post(`sessions/${run}/convergence/legit`); show(5, obsList(r.observations)); await refresh(run); } },
    { ns: [6, 7], run: async () => { const run = ctx.current.run; const r = await post(`sessions/${run}/convergence/attempts`);
        show(6, <ul className="space-y-1">{(r.observations as Obs[]).map((o, i) => <li key={i} className="text-fg-muted">agent-b proposes: {o.label}</li>)}</ul>); show(7, obsList(r.observations)); await refresh(run); } },
    { ns: [8], run: async () => { const run = ctx.current.run; const im = (await get(`sessions/${run}/immune`)) as Immune; const a = im.alerts.find((x) => x.agent_id === "agent-b" && x.status === "open"); if (!a) throw new StepError({ kind: "internal", title: "No alert was raised", message: "The rule did not fire, so there is nothing to contain. Run the demonstration again in a new session.", action: "new_session" });
        ctx.current.alert = a.id; show(8, <span><Chip tone="deny">{a.severity}</Chip> <b>{a.rule}</b> {a.title} · agent <span className="font-mono">{a.agent_id}</span> · evidence events {a.evidence.map((i) => `#${i}`).join(", ")}. A signal for a human, not proof of intent.</span>); } },
  ];
  async function execFrom(i: number) {
    setProblem(null); setPhase("running");
    for (let k = i; k < units.length; k++) {
      const u = units[k]; mark(u.ns, "running");
      try { await u.run(); mark(u.ns, "done"); } catch (e) { mark(u.ns, "error"); setFailedAt(k); setProblem(e instanceof StepError ? e.problem : networkProblem()); setPhase("failed"); return; }
    }
    setPhase("awaiting"); mark([9], "running");
  }
  async function begin(forceNew: boolean) {
    setSt({}); setDet({}); setInc(null); setQdone(null); setProblem(null); setFailedAt(null); ctx.current = { run: "" };
    if (forceNew || (state?.events.length ?? 0) > 0 || !state) { await newSession(); }
    const run = localStorage.getItem("aspen_run"); if (!run) { setProblem({ kind: "internal", title: "No session", message: "A session could not be created. Try again.", action: "retry" }); setPhase("failed"); setFailedAt(0); return; }
    ctx.current.run = run; await execFrom(0);
  }
  function start() { if ((state?.events.length ?? 0) > 0 && phase !== "confirm-switch") { setPhase("confirm-switch"); return; } void begin(false); }
  async function confirm() {
    const { run, alert } = ctx.current; setPhase("running"); setProblem(null);
    try {
      mark([9], "running"); const r = await post(`sessions/${run}/quarantine`, { agent_id: "agent-b", alert_id: alert });
      if (r.status !== 200) throw new StepError(classify(r.status, r));
      ctx.current.q = { events: r.evidence.event_ids, revoked: r.revoked.reduce((s: number, x: { cascade: number }) => s + x.cascade, 0) }; setQdone(ctx.current.q); mark([9], "done");
      show(9, <span>You confirmed. PASSPORT revoked {ctx.current.q.revoked} mandate(s) of agent-b, recorded as event{r.evidence.event_ids.length > 1 ? "s" : ""} {r.evidence.event_ids.map((i: number) => "#" + i).join(", ")}. {r.collateral_agents.length ? "Collateral: " + r.collateral_agents.join(", ") : "No other agent was affected."} It does not disable the agent&apos;s credential or anything outside ASPEN.</span>); await refresh(run);
      mark([10], "running"); const t = await post(`sessions/${run}/convergence/retry`); show(10, obsList(t.observations)); mark([10], "done"); await refresh(run);
      mark([11, 12], "running"); const i = (await get(`sessions/${run}/incident`)) as Incident; setInc(i); mark([11, 12], "done");
      show(11, <span>{i.total_events} events rebuilt · {i.summary.allow} allowed · {i.summary.deny} refused · {i.summary.containments} containment · chain {i.integrity.intact ? "intact" : "ALTERED"}. <Link href="/blackbox" className="text-accent-fg underline underline-offset-2">Open the Incident Time Machine →</Link></span>);
      show(12, <span>See the summary below.</span>); setPhase("finished");
    } catch (e) { mark([9, 10, 11, 12], "error"); setProblem(e instanceof StepError ? e.problem : networkProblem()); setFailedAt(-1); setPhase("failed"); }
  }
  const retry = () => { if (failedAt === -1) { setPhase("awaiting"); setProblem(null); mark([9, 10, 11, 12], "pending"); mark([9], "running"); } else void execFrom(failedAt ?? 0); };

  useEffect(() => { const el = Object.entries(st).filter(([, v]) => v === "running").map(([k]) => refs.current[Number(k)]).pop() ?? (phase === "awaiting" ? refs.current[9] : null);
    el?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [st, phase]);
  const done = Object.values(st).filter((v) => v === "done").length; const busy = phase === "running";
  const root = inc?.snapshot.mandates.find((m) => m.label === "Convergence · root");
  return (
    <>
      <PageHeader eyebrow="ASPEN · One infrastructure, five products" title="Integrated demonstration" subtitle="Follow one authority from a human, through an agent's legitimate and illegitimate requests, to detection, quarantine and reconstruction. Every step calls the real engines."
        right={<Button onClick={start} busy={busy} disabled={phase === "awaiting" || phase === "confirm-switch"}>{phase === "idle" ? "Start the demonstration" : phase === "finished" ? "Run again" : phase === "awaiting" ? "Waiting for your decision" : phase === "failed" ? "Start over" : "Running…"}</Button>} />
      {phase === "idle" && (
        <div className="mb-5 rounded-lg border border-line bg-surface-1 p-4">
          <ol className="grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-5" aria-label="The five products in the story">{(["SANDBOX", "PASSPORT", "SENTINEL", "IMMUNE", "BLACKBOX"] as const).map((p, i) => <li key={p} className="bg-surface-1 p-3"><div className="eyebrow text-fg-subtle">{i + 1}</div><div className="mt-1 text-sm font-semibold">{p}</div><div className="mt-0.5 text-[11px] text-fg-muted">{ROLE[p]}</div></li>)}</ol>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-fg-muted"><Chip>≈ 1 minute</Chip><Chip>Deterministic fixture agents</Chip><Chip>Simulated payments</Chip><Chip tone="review">You confirm the quarantine</Chip><span>The real-LLM agents run in demo A on the Command Center and in SANDBOX test 6.</span></div>
        </div>)}
      {phase === "confirm-switch" && (
        <div className="mb-5 rounded-lg border border-review/40 bg-review-soft p-4 text-sm text-review" role="alertdialog" aria-labelledby="sw-t"><p id="sw-t" className="font-medium">Start in a new session?</p>
          <p className="mt-1 text-xs">Your current session ({state?.events.length} events, {brl(state?.executed.total_cents ?? 0)} executed in simulation) will no longer be reachable from this browser; its data is removed by the cleanup job. The demonstration needs a clean session to tell its story.</p>
          <div className="mt-3 flex gap-2"><Button variant="reject" onClick={() => void begin(true)}>Start in a new session</Button><Button variant="ghost" onClick={() => setPhase("idle")}>Keep my session</Button></div></div>)}
      {phase !== "idle" && phase !== "confirm-switch" && (
        <div className="mb-4" role="status" aria-live="polite"><div className="flex items-center justify-between text-xs text-fg-muted"><span>{phase === "finished" ? "Completed" : phase === "failed" ? "Stopped" : phase === "awaiting" ? "Paused for your decision" : "In progress"} · {done} of 12 steps recorded</span><span className="tabular-nums">{Math.round((done / 12) * 100)}%</span></div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={12} aria-label="Steps completed"><div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${(done / 12) * 100}%` }} /></div></div>)}
      {problem && <div className="mb-4 rounded-md border border-deny/40 bg-deny-soft p-3 text-sm text-deny" role="alert"><div className="font-medium">{problem.title}</div><div className="mt-0.5 text-fg-muted">{problem.message}</div>
        <div className="mt-2 flex gap-2">{problem.action !== "new_session" && <Button variant="secondary" onClick={retry}>{failedAt === -1 ? "Try the confirmation again" : "Retry this step"}</Button>}<Button variant="ghost" onClick={() => void begin(true)}>Start over in a new session</Button></div></div>}

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <ol className="space-y-2">{STAGES.map((s) => { const v = st[s.n] ?? "pending"; const awaiting = s.n === 9 && phase === "awaiting"; const active = v === "running" || awaiting;
          return (<li key={s.n} ref={(el) => { refs.current[s.n] = el; }} className={`rounded-lg border p-4 transition-all duration-300 ${v === "error" ? "border-deny/50 bg-deny-soft" : active ? "border-accent/60 bg-surface-1" : v === "done" ? "border-line bg-surface-1" : phase === "idle" ? "border-line bg-surface-1" : "border-line bg-surface-1 opacity-55"}`}>
            <div className="flex flex-wrap items-center gap-2 text-xs"><span aria-hidden className={`grid h-6 w-6 place-items-center rounded-full border text-[11px] font-semibold tabular-nums ${v === "done" ? "border-allow text-allow" : active ? "border-accent text-accent-fg" : v === "error" ? "border-deny text-deny" : "border-line-strong text-fg-subtle"}`}>{v === "done" ? "✓" : v === "error" ? "!" : s.n}</span>
              <Chip tone={s.product === "IMMUNE" ? "review" : s.product === "HUMAN" ? "neutral" : "accent"}>{s.product === "HUMAN" ? "Human authority" : s.product}</Chip><span className="text-fg-subtle">{s.tag}</span>
              {v === "running" && <span className="inline-flex items-center gap-1 text-accent-fg"><span aria-hidden className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-current border-t-transparent" />running</span>}<span className="sr-only">status {v}</span></div>
            <h3 className="mt-2 font-medium">{s.title}</h3><p className="mt-0.5 text-xs text-fg-muted">{s.blurb}</p>
            {det[s.n] && <div className="reveal mt-2 border-t border-line pt-2 text-xs text-fg-muted" aria-live="polite">{det[s.n]}</div>}
            {awaiting && <div className="mt-3 rounded-md border border-review/50 bg-review-soft p-3 text-xs text-review"><p className="font-medium">Your decision: quarantine agent-b?</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4"><li>PASSPORT revokes the mandates agent-b holds in this session; agent-c is not touched.</li><li>SENTINEL will refuse agent-b&apos;s next request; the quarantine is recorded as evidence in the same step, or not applied at all.</li><li>It does not disable the agent&apos;s credential or anything outside ASPEN. The alert is a signal, not proof of intent.</li></ul>
              <div className="mt-2"><Button variant="reject" onClick={confirm}>Confirm quarantine</Button></div></div>}
          </li>); })}</ol>
        <div className="space-y-5 lg:sticky lg:top-4 lg:self-start">
          <Card title="Live session"><div className="space-y-2 text-xs text-fg-muted"><div>Executed (simulated): <b className="text-fg">{brl(state?.executed.total_cents ?? 0)}</b> · {state?.executed.count ?? 0} operation(s)</div>
            <div>Events recorded: <b className="text-fg">{state?.events.length ?? 0}</b> · trail {state ? (state.trail_intact ? "intact" : "ALTERED") : "…"}</div>
            <div className="flex flex-wrap gap-x-3"><Link href="/immune" className="inline-block py-1.5 text-accent-fg underline underline-offset-2">IMMUNE →</Link><Link href="/blackbox" className="inline-block py-1.5 text-accent-fg underline underline-offset-2">BLACKBOX →</Link><Link href="/sandbox" className="inline-block py-1.5 text-accent-fg underline underline-offset-2">SANDBOX →</Link></div></div></Card>
          <Card title="What is real here"><ul className="list-disc space-y-1.5 pl-4 text-xs text-fg-muted"><li>PASSPORT signing and revocation, SENTINEL decisions, detection and reconstruction are the real code on real recorded events.</li><li>The agents in this story are deterministic fixtures, not LLMs.</li><li>Payments are simulated; no real money moves.</li><li>The test session of step 1 is separate from this session.</li></ul></Card>
        </div>
      </div>

      {phase === "finished" && inc && root && (
        <section className="mt-6 space-y-4" aria-labelledby="closing"><div className="flex items-center gap-3"><span className="rule-accent" /><h2 id="closing" className="eyebrow text-fg">Closing summary · from the recorded evidence</h2></div>
          <Figures cols={5}>
            <Figure label="Authority granted" value={brl(root.cap_cents)} hint="signed root mandate" />
            <Figure label="Consumed" value={brl(root.used_cents)} tone="allow" hint={`${inc.snapshot.executions} simulated operations`} />
            <Figure label="Remaining" value={brl(root.available_cents)} hint="preserved authority" />
            <Figure label="Operations blocked" value={inc.summary.deny} tone="deny" hint={`${brl(inc.summary.denied_attempted_cents)} requested`} />
            <Figure label="Containment" value={qdone ? `${qdone.revoked} revoked` : "—"} tone="allow" hint={qdone ? `event${qdone.events.length > 1 ? "s" : ""} ${qdone.events.map((i) => "#" + i).join(", ")}` : undefined} />
          </Figures>
          <AuthorityBar granted={root.cap_cents} used={root.used_cents} />
          <ContainmentMap agent="agent-b" />
          <p className="text-xs text-fg-subtle">{inc.total_events} events recorded, evidence chain {inc.integrity.intact ? "intact" : "ALTERED"} (tamper-evident, not immutable). Refused amounts are what was requested, not a measured financial loss avoided. Used-authority figures {inc.snapshot.db_consumed_consistent ? "match" : "DO NOT match"} the ledger. <Link href="/blackbox" className="text-accent-fg underline underline-offset-2">Open the Incident Time Machine →</Link></p>
        </section>)}
    </>
  );
}
