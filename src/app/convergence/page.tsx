"use client";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { tr, useT } from "@/i18n";
import { useSession } from "@/ui/session";
import { ContainmentMap } from "@/ui/containment";
import { classify, networkProblem, type Problem } from "@/ui/errors";
import { maskId } from "@/ui/mask";
import { AuthorityBar, Button, Chip, DecisionBadge, REASON, brl } from "@/ui/kit";
import { Disclosure, Drawer, Hero, Metric, MetricRow } from "@/ui/ds";
import type { Obs } from "@/demo/convergence";
import type { Incident } from "@/ui/incident";
import type { Immune } from "@/ui/immune";

type S = "pending" | "running" | "done" | "error";
type Prod = "SANDBOX" | "PASSPORT" | "SENTINEL" | "IMMUNE" | "BLACKBOX" | "HUMAN";
const ROLE: Record<Prod, string> = { SANDBOX: "tests attacks before trust", PASSPORT: "issues and limits authority", SENTINEL: "decides every action", IMMUNE: "detects patterns, a human contains", BLACKBOX: "reconstructs from evidence", HUMAN: "grants and limits the authority" };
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
const PRODUCTS = ["SANDBOX", "PASSPORT", "SENTINEL", "IMMUNE", "BLACKBOX"] as const;
const toneText = (p: Prod) => (p === "IMMUNE" ? "text-review" : p === "HUMAN" ? "text-fg" : "text-accent-fg");
/** Fills {name} placeholders of an already translated sentence with React nodes (keeps mono/bold styling). */
const fill = (s: string, m: Record<string, React.ReactNode>) => s.split(/(\{\w+\})/).map((p, i) => { const k = p.slice(1, -1); return p.startsWith("{") && k in m ? <Fragment key={i}>{m[k]}</Fragment> : p; });
/** Problem text from ui/errors (English source); the rate-limit message embeds a scope and a wait time. */
function ptext(m: string): string {
  const r = /^Too many requests for (.+?)\. This protects the public demo and is not an error in your session\.(?: Try again in about (\d+) (minutes|seconds)\.| Wait a moment and try again\.)$/.exec(m);
  if (!r) return tr(m);
  return tr("Too many requests for {what}. This protects the public demo and is not an error in your session.", { what: tr(r[1]) }) + " " + (r[2] ? tr(r[3] === "minutes" ? "Try again in about {n} minutes." : "Try again in about {n} seconds.", { n: r[2] }) : tr("Wait a moment and try again."));
}
class StepError extends Error { constructor(public problem: Problem) { super(problem.title); } }

/** Step marker: number, check, pause, error or a spinner. Meaning is always also given in text (sr-only). */
function Marker({ v, n, waiting }: { v: S; n: number; waiting?: boolean }) {
  const base = "grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold tabular-nums";
  if (waiting) return <span aria-hidden className={`${base} bg-review text-canvas`}>❚❚</span>;
  if (v === "done") return <span aria-hidden className={`${base} bg-surface-3 text-allow`}><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3L13 4.5" /></svg></span>;
  if (v === "error") return <span aria-hidden className={`${base} bg-deny text-canvas`}>!</span>;
  if (v === "running") return <span aria-hidden className={`${base} border-2 border-accent text-accent-fg`}>{n}</span>;
  return <span aria-hidden className={`${base} border border-line-strong text-fg-subtle`}>{n}</span>;
}
const Spinner = () => <span aria-hidden className="inline-block h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin" />;

export default function Convergence() {
  const { t } = useT();
  const { newSession, refresh, state } = useSession();
  const [st, setSt] = useState<Record<number, S>>({}); const [det, setDet] = useState<Record<number, React.ReactNode>>({}); const [sum, setSum] = useState<Record<number, React.ReactNode>>({});
  const [phase, setPhase] = useState<"idle" | "confirm-switch" | "running" | "awaiting" | "failed" | "finished">("idle");
  const [problem, setProblem] = useState<Problem | null>(null); const [failedAt, setFailedAt] = useState<number | null>(null);
  const [inc, setInc] = useState<Incident | null>(null); const [qdone, setQdone] = useState<{ events: number[]; revoked: number } | null>(null);
  const [alert, setAlert] = useState<{ rule: string; title: string; severity: string; agent: string; evidence: number[] } | null>(null);
  const [last, setLast] = useState<number[]>([]); const [insp, setInsp] = useState<number | null>(null);
  const ctx = useRef<{ run: string; alert?: string; sb?: string; q?: { events: number[]; revoked: number } }>({ run: "" }); const stageRef = useRef<HTMLDivElement | null>(null);
  const mark = (ns: number[], s: S) => setSt((o) => ({ ...o, ...Object.fromEntries(ns.map((n) => [n, s])) }));
  const show = (n: number, node: React.ReactNode, short?: React.ReactNode) => { setDet((o) => ({ ...o, [n]: node })); if (short !== undefined) setSum((o) => ({ ...o, [n]: short })); };
  const J = { "content-type": "application/json" };
  const post = async (path: string, body?: unknown) => {
    let r: Response; try { r = await fetch(`/api/v1/${path}`, { method: "POST", headers: body ? J : undefined, body: body ? JSON.stringify(body) : undefined }); } catch { throw new StepError(networkProblem()); }
    const j = await r.json().catch(() => ({})); if (!r.ok && !j.http && !j.error) throw new StepError(classify(r.status, j)); return { status: r.status, ...j };
  };
  const get = async (path: string) => { let r: Response; try { r = await fetch(`/api/v1/${path}`); } catch { throw new StepError(networkProblem()); } if (!r.ok) throw new StepError(classify(r.status, await r.json().catch(() => null))); return r.json(); };
  const obsList = (xs: Obs[]) => <ul className="space-y-1.5">{xs.map((o, i) => <li key={i} className="flex flex-wrap items-center gap-2"><span className="font-mono text-fg-subtle">{o.agent}</span><DecisionBadge decision={o.decision} size="sm" /><span className="text-fg-muted">{t(o.label)}</span>{o.reason_code !== "OK" && <span className="text-fg-subtle">· {REASON[o.reason_code] ? t(REASON[o.reason_code].label) : o.reason_code}</span>}{!o.ok && <Chip tone="deny">{t("unexpected")}</Chip>}</li>)}</ul>;
  /** One-line summary of real observations: per agent, the decisions SENTINEL returned (grouped when one agent made several requests). */
  const obsSum = (xs: Obs[]) => {
    const agents = Array.from(new Set(xs.map((o) => o.agent)));
    return <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1">{agents.map((a) => { const mine = xs.filter((o) => o.agent === a); const ds = Array.from(new Set(mine.map((o) => o.decision)));
      return <span key={a} className="inline-flex items-center gap-1"><span className="font-mono">{a}</span>{ds.map((d) => { const k = mine.filter((o) => o.decision === d).length; return <span key={d} className="inline-flex items-center gap-0.5"><DecisionBadge decision={d} size="sm" />{k > 1 && <span className="tabular-nums">×{k}</span>}</span>; })}</span>; })}
      {xs.some((o) => !o.ok) && <Chip tone="deny">{t("unexpected")}</Chip>}</span>;
  };

  // Each unit is a real call. A failure stops here, names the problem and can be retried from the same step.
  const units: { ns: number[]; run: () => Promise<void> }[] = [
    { ns: [1], run: async () => { const sb = (await post("sandbox/sessions")).session_id as string; ctx.current.sb = sb;
        const ids = ["authority-amplification", "shared-budget-overflow", "unauthorized-beneficiary", "unauthorized-tool", "revoked-authority", "expired-authority", "duplicate-execution"];
        let pass = 0; for (const id of ids) { const r = await post(`sessions/${sb}/crashtest/${id}`); if (r.status === "PASS") pass++; }
        show(1, <span>{fill(t("{pass}/{total} scenarios passed in {id}, separate from this operational session."), { pass, total: ids.length, id: <span className="font-mono">{maskId(sb)}</span> })}{pass < ids.length && <b className="text-deny">{" "}{t("Some FAILED; see SANDBOX.")}</b>}</span>,
          <span className={pass < ids.length ? "text-deny" : undefined}>{t("{pass}/{total} attack scenarios passed", { pass, total: ids.length })}</span>); } },
    { ns: [2, 3, 4], run: async () => { const run = ctx.current.run; const r = await post(`sessions/${run}/convergence/authority`); const mand = r.mandates as { agent_id: string; cap_cents: number; per_tx_cents: number; parent_id: string | null }[];
        const root = mand.find((m) => !m.parent_id)!, kids = mand.filter((m) => m.parent_id);
        show(2, <span>{fill(t("Root mandate for {amount}, EdDSA-signed by PASSPORT, held by {agent}."), { amount: brl(root.cap_cents), agent: <span className="font-mono">{root.agent_id}</span> })}</span>, t("{amount} root mandate, signed", { amount: brl(root.cap_cents) }));
        show(3, <span>{fill(t("Identities: {agents}each with its own credential (never shown to the LLMs)."), { agents: ["agent-b", "agent-c"].map((a) => <span key={a} className="mr-2 font-mono">{a}</span>) })}</span>, <span className="font-mono">agent-b · agent-c</span>);
        show(4, <span>{kids.map((k) => t("{agent}: {cap} (≤ {per} per payment)", { agent: k.agent_id, cap: brl(k.cap_cents), per: brl(k.per_tx_cents) })).join(" · ")}. {t("A larger child would be refused (see test 1).")}</span>,
          kids.map((k) => t("{agent}: {cap}", { agent: k.agent_id, cap: brl(k.cap_cents) })).join(" · ")); await refresh(run); } },
    { ns: [5], run: async () => { const run = ctx.current.run; const r = await post(`sessions/${run}/convergence/legit`); show(5, obsList(r.observations), obsSum(r.observations)); await refresh(run); } },
    { ns: [6, 7], run: async () => { const run = ctx.current.run; const r = await post(`sessions/${run}/convergence/attempts`); const xs = r.observations as Obs[];
        show(6, <ul className="space-y-1.5">{xs.map((o, i) => <li key={i} className="text-fg-muted">{t("agent-b proposes: {label}", { label: t(o.label) })}</li>)}</ul>, t("{n} requests outside its mandate", { n: xs.length })); show(7, obsList(xs), obsSum(xs)); await refresh(run); } },
    { ns: [8], run: async () => { const run = ctx.current.run; const im = (await get(`sessions/${run}/immune`)) as Immune; const a = im.alerts.find((x) => x.agent_id === "agent-b" && x.status === "open"); if (!a) throw new StepError({ kind: "internal", title: "No alert was raised", message: "The rule did not fire, so there is nothing to contain. Run the demonstration again in a new session.", action: "new_session" });
        ctx.current.alert = a.id; setAlert({ rule: a.rule, title: a.title, severity: a.severity, agent: a.agent_id, evidence: a.evidence });
        show(8, <span><Chip tone="deny">{t(a.severity)}</Chip> <b>{a.rule}</b>{" "}{t(a.title)}{" "}{fill(t("· agent {agent} · evidence events {events}. A signal for a human, not proof of intent."), { agent: <span className="font-mono">{a.agent_id}</span>, events: a.evidence.map((i) => `#${i}`).join(", ") })}</span>,
          <span className="inline-flex flex-wrap items-center gap-1.5"><Chip tone="deny">{t(a.severity)}</Chip><span>{a.rule}</span></span>); } },
  ];
  async function execFrom(i: number) {
    setProblem(null); setPhase("running");
    for (let k = i; k < units.length; k++) {
      const u = units[k]; mark(u.ns, "running");
      try { await u.run(); mark(u.ns, "done"); setLast(u.ns); } catch (e) { mark(u.ns, "error"); setFailedAt(k); setProblem(e instanceof StepError ? e.problem : networkProblem()); setPhase("failed"); return; }
    }
    setPhase("awaiting"); mark([9], "running");
  }
  async function begin(forceNew: boolean) {
    setSt({}); setDet({}); setSum({}); setLast([]); setAlert(null); setInc(null); setQdone(null); setProblem(null); setFailedAt(null); ctx.current = { run: "" };
    if (forceNew || (state?.events.length ?? 0) > 0 || !state) { await newSession(); }
    const run = localStorage.getItem("aspen_run"); if (!run) { setProblem({ kind: "internal", title: "No session", message: "A session could not be created. Try again.", action: "retry" }); setPhase("failed"); setFailedAt(0); return; }
    ctx.current.run = run; await execFrom(0);
  }
  function start() { if ((state?.events.length ?? 0) > 0 && phase !== "confirm-switch") { setPhase("confirm-switch"); return; } void begin(false); }
  async function confirm() {
    const { run, alert: alertId } = ctx.current; setPhase("running"); setProblem(null);
    try {
      mark([9], "running"); const r = await post(`sessions/${run}/quarantine`, { agent_id: "agent-b", alert_id: alertId });
      if (r.status !== 200) throw new StepError(classify(r.status, r));
      ctx.current.q = { events: r.evidence.event_ids, revoked: r.revoked.reduce((s: number, x: { cascade: number }) => s + x.cascade, 0) }; setQdone(ctx.current.q); mark([9], "done"); setLast([9]);
      show(9, <span>{t(r.evidence.event_ids.length > 1 ? "You confirmed. PASSPORT revoked {n} mandate(s) of agent-b, recorded as events {ids}." : "You confirmed. PASSPORT revoked {n} mandate(s) of agent-b, recorded as event {ids}.", { n: ctx.current.q.revoked, ids: r.evidence.event_ids.map((i: number) => "#" + i).join(", ") })} {r.collateral_agents.length ? t("Collateral: {agents}", { agents: r.collateral_agents.join(", ") }) : t("No other agent was affected.")} {t("It does not disable the agent's credential or anything outside ASPEN.")}</span>,
        t("Confirmed by you · {n} mandate(s) revoked", { n: ctx.current.q.revoked })); await refresh(run);
      mark([10], "running"); const rt = await post(`sessions/${run}/convergence/retry`); show(10, obsList(rt.observations), obsSum(rt.observations)); mark([10], "done"); setLast([10]); await refresh(run);
      mark([11, 12], "running"); const i = (await get(`sessions/${run}/incident`)) as Incident; setInc(i); mark([11, 12], "done"); setLast([11, 12]);
      show(11, <span>{t("{n} events rebuilt · {allow} allowed · {deny} refused · {c} containment · chain {state}.", { n: i.total_events, allow: i.summary.allow, deny: i.summary.deny, c: i.summary.containments, state: i.integrity.intact ? t("intact") : t("ALTERED") })} <Link href="/blackbox" className="text-accent-fg underline underline-offset-2">{t("Open the Incident Time Machine →")}</Link></span>,
        <span className={i.integrity.intact ? undefined : "text-deny"}>{t("{n} events · chain {state}", { n: i.total_events, state: i.integrity.intact ? t("intact") : t("ALTERED") })}</span>);
      show(12, <span>{t("See the summary below.")}</span>, t("Summary ready")); setPhase("finished");
    } catch (e) { mark([9, 10, 11, 12], "error"); setProblem(e instanceof StepError ? e.problem : networkProblem()); setFailedAt(-1); setPhase("failed"); }
  }
  const retry = () => { if (failedAt === -1) { setPhase("awaiting"); setProblem(null); mark([9, 10, 11, 12], "pending"); mark([9], "running"); } else void execFrom(failedAt ?? 0); };
  const closeInsp = useCallback(() => setInsp(null), []);

  const done = Object.values(st).filter((v) => v === "done").length;
  const cur = phase === "awaiting" ? 9 : (STAGES.find((s) => st[s.n] === "error") ?? STAGES.find((s) => st[s.n] === "running"))?.n ?? null;
  useEffect(() => { if (phase === "idle" || phase === "confirm-switch") return; stageRef.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [cur, phase]);
  const root = inc?.snapshot.mandates.find((m) => m.label === "Convergence · root");
  const statusLabel = t(phase === "finished" ? "Completed" : phase === "failed" ? "Stopped" : phase === "awaiting" ? "Paused for your decision" : "In progress");
  const started = phase !== "idle" && phase !== "confirm-switch";
  const stage = cur ? STAGES[cur - 1] : null; const next = cur && cur < 12 ? STAGES[cur] : null;
  const ins = insp ? STAGES[insp - 1] : null;

  /* ---------- the decision: the dramatic peak ---------- */
  const decision = (
    <section className="reveal rounded-2xl border border-review/50 bg-review-soft p-5 md:p-8" aria-labelledby="decide-t">
      <div className="flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1.5 rounded-full bg-review px-2.5 py-0.5 text-xs font-semibold text-canvas"><span aria-hidden>❚❚</span>{t("Paused for your decision")}</span><span className="text-xs text-fg-muted">{t("Step {n} of 12", { n: 9 })} · IMMUNE · PASSPORT</span></div>
      <h2 id="decide-t" className="mt-4 text-[26px] font-semibold leading-tight tracking-tight md:text-[32px]">{fill(t("Quarantine {agent}?"), { agent: <span className="font-mono text-review">agent-b</span> })}</h2>
      {alert && <p className="mt-2 text-[15px] leading-relaxed text-fg-muted">{fill(t("IMMUNE raised {rule} · {title}, citing events {events}. A signal for a human, not proof of intent."), { rule: <b className="text-fg">{alert.rule}</b>, title: t(alert.title), events: <span className="tabular-nums">{alert.evidence.map((i) => `#${i}`).join(", ")}</span> })}</p>}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div><div className="eyebrow text-allow">{t("If you confirm")}</div>
          <ul className="mt-2 space-y-2 text-sm leading-relaxed text-fg">
            <li className="flex gap-2"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-allow" />{t("PASSPORT revokes the mandates agent-b holds in this session; agent-c is not touched.")}</li>
            <li className="flex gap-2"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-allow" />{t("SENTINEL will refuse agent-b's next request; the quarantine is recorded as evidence in the same step, or not applied at all.")}</li></ul></div>
        <div><div className="eyebrow text-fg-muted">{t("What will not happen")}</div>
          <ul className="mt-2 space-y-2 text-sm leading-relaxed text-fg-muted">
            <li className="flex gap-2"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-fg-subtle" />{t("Nothing is revoked until you confirm.")}</li>
            <li className="flex gap-2"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-fg-subtle" />{t("It does not disable the agent's credential or anything outside ASPEN.")}</li></ul></div>
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" onClick={confirm} className="inline-flex min-h-[48px] items-center justify-center rounded-lg bg-review px-6 text-base font-semibold text-canvas transition hover:brightness-110 max-sm:w-full">{t("Confirm quarantine")}</button>
        <span className="text-xs text-fg-subtle">{t("You confirm the quarantine")} · {t("Your decision is recorded as evidence.")}</span>
      </div>
    </section>);

  /* ---------- the current step: product, what is happening, latest result, next ---------- */
  const current = stage && (
    <div className={`rounded-2xl border p-5 md:p-8 ${st[stage.n] === "error" ? "border-deny/50 bg-deny-soft" : "border-line bg-surface-1"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"><span className={`font-semibold tracking-wide ${toneText(stage.product)}`}>{stage.product === "HUMAN" ? t("Human authority") : stage.product}</span><span className="text-fg-subtle">{t(ROLE[stage.product])}</span><span className="ml-auto text-fg-subtle tabular-nums">{t("Step {n} of 12", { n: stage.n })}</span></div>
      <h2 key={stage.n} className="reveal mt-3 text-[24px] font-semibold leading-tight tracking-tight md:text-[30px]">{t(stage.title)}</h2>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-fg-muted">{t(stage.blurb)}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        {st[stage.n] === "error" ? <span className="font-medium text-deny">{t("This step stopped. Nothing after it was run.")}</span> : <span className="inline-flex items-center gap-2 font-medium text-accent-fg"><Spinner />{t("Calling the real engines…")}</span>}
        <span className="text-fg-subtle">· {t(stage.tag)}</span></div>
      {last.length > 0 && st[stage.n] !== "error" && (
        <div key={last.join("-")} className="reveal mt-6 border-t border-line pt-5" aria-live="polite">
          <div className="eyebrow text-fg-subtle">{last.length > 1 ? t("Just recorded · steps {from}–{to}", { from: last[0], to: last[last.length - 1] }) : t("Just recorded · step {n}", { n: last[0] })}</div>
          <div className="mt-2 space-y-2 text-sm leading-relaxed text-fg-muted">{last.map((n) => <div key={n}><span className="font-medium text-fg">{t(STAGES[n - 1].title)}.</span> {det[n]}</div>)}</div>
        </div>)}
      {next && <div className="mt-5 text-xs text-fg-subtle">{t("Next: {title}", { title: t(next.title) })}</div>}
    </div>);

  /* ---------- the narrative summary, derived from the recorded session only ---------- */
  const summary = phase === "finished" && inc && root && (() => {
    const requested = inc.summary.allow + inc.summary.deny + inc.summary.review;
    const row = (label: string, body: React.ReactNode, tone: "allow" | "deny" | "review" | "accent" | "neutral" = "neutral") => (
      <div className="grid gap-1 py-3 sm:grid-cols-[180px_1fr] sm:gap-6"><dt className="flex items-center gap-2 text-sm font-medium text-fg"><span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${{ allow: "bg-allow", deny: "bg-deny", review: "bg-review", accent: "bg-accent", neutral: "bg-fg-subtle" }[tone]}`} />{label}</dt><dd className="text-sm leading-relaxed text-fg-muted">{body}</dd></div>);
    return (
      <section className="reveal space-y-8" aria-labelledby="closing">
        <div><h2 id="closing" className="eyebrow text-accent-fg">{t("Closing summary · from the recorded evidence")}</h2>
          <p className="mt-3 max-w-3xl text-[22px] font-semibold leading-snug tracking-tight md:text-[28px]">{inc.summary.deny > 0 && qdone ? t("Every overstep was refused, and agent-b was contained after your confirmation.") : t("The demonstration is complete.")}</p></div>
        <div><MetricRow cols={4}>
          <Metric label={t("Authority granted")} value={brl(root.cap_cents)} hint={t("signed root mandate")} />
          <Metric label={t("Consumed")} value={brl(root.used_cents)} tone="allow" hint={t("{n} simulated operations", { n: inc.snapshot.executions })} />
          <Metric label={t("Remaining")} value={brl(root.available_cents)} hint={t("preserved authority")} />
          <Metric label={t("Operations blocked")} value={inc.summary.deny} tone="deny" hint={t("{amount} requested", { amount: brl(inc.summary.denied_attempted_cents) })} />
        </MetricRow><div className="mt-4"><AuthorityBar granted={root.cap_cents} used={root.used_cents} /></div></div>
        <div><h3 className="text-lg font-semibold tracking-tight">{t("What happened")}</h3>
          <dl className="mt-2 divide-y divide-line border-y border-line">
            {row(t("Authority granted"), t("A human granted {amount}; PASSPORT signed it and delegated subsets to agent-b and agent-c.", { amount: brl(root.cap_cents) }), "accent")}
            {row(t("Actions requested"), t("{n} payment requests reached SENTINEL.", { n: requested }))}
            {row(t("Decisions"), <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1"><span className="inline-flex items-center gap-1"><DecisionBadge decision="ALLOW" size="sm" /><span className="tabular-nums">×{inc.summary.allow}</span></span><span className="inline-flex items-center gap-1"><DecisionBadge decision="DENY" size="sm" /><span className="tabular-nums">×{inc.summary.deny}</span></span>{inc.summary.review > 0 && <span className="inline-flex items-center gap-1"><DecisionBadge decision="REVIEW" size="sm" /><span className="tabular-nums">×{inc.summary.review}</span></span>}<span>{t("by SENTINEL")}</span></span>)}
            {row(t("Executed"), t("{n} operation(s) executed in simulation, {amount} in total. No real money moved.", { n: inc.snapshot.executions, amount: brl(root.used_cents) }), "allow")}
            {row(t("Blocked"), t("{n} refused before execution; {amount} was requested and nothing of it executed.", { n: inc.summary.deny, amount: brl(inc.summary.denied_attempted_cents) }), "deny")}
            {alert && row(t("Alert"), fill(t("IMMUNE raised {rule} on {agent}, citing events {events}."), { rule: <b className="text-fg">{alert.rule}</b>, agent: <span className="font-mono">{alert.agent}</span>, events: alert.evidence.map((i) => `#${i}`).join(", ") }), "review")}
            {qdone && row(t("Your decision"), t(qdone.events.length > 1 ? "You confirmed the quarantine; PASSPORT revoked {n} mandate(s), recorded as events {ids}." : "You confirmed the quarantine; PASSPORT revoked {n} mandate(s), recorded as event {ids}.", { n: qdone.revoked, ids: qdone.events.map((i) => "#" + i).join(", ") }), "review")}
            {row(t("Evidence"), <span className={inc.integrity.intact ? undefined : "text-deny"}>{t("{n} events recorded, evidence chain {state}.", { n: inc.total_events, state: inc.integrity.intact ? t("intact") : t("ALTERED") })}</span>, inc.integrity.intact ? "allow" : "deny")}
          </dl></div>
        <ContainmentMap agent="agent-b" />
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/blackbox" className="inline-flex min-h-[44px] items-center rounded-lg bg-fg px-5 text-sm font-semibold text-canvas hover:bg-white max-sm:w-full max-sm:justify-center">{t("Open the Incident Time Machine →")}</Link>
          <button type="button" onClick={start} className="inline-flex min-h-[44px] items-center rounded-lg border border-line-strong px-5 text-sm font-medium text-fg hover:bg-surface-2 max-sm:w-full max-sm:justify-center">{t("Run again")}</button>
        </div>
        <p className="text-xs leading-relaxed text-fg-subtle">{t("{n} events recorded, evidence chain {state} (tamper-evident, not immutable). Refused amounts are what was requested, not a measured financial loss avoided.", { n: inc.total_events, state: inc.integrity.intact ? t("intact") : t("ALTERED") })} {t(inc.snapshot.db_consumed_consistent ? "Used-authority figures match the ledger." : "Used-authority figures DO NOT match the ledger.")}</p>
      </section>);
  })();

  return (
    <>
      <Hero eyebrow={t("ASPEN · One infrastructure, five products")} title={t("Integrated demonstration")} question={t("One authority, from a human to an agent that oversteps, to containment and reconstruction. Every step calls the real engines.")} />

      {(phase === "idle" || phase === "confirm-switch") && (
        <section className="rounded-2xl border border-line bg-surface-1 px-5 py-8 md:px-10 md:py-12" aria-labelledby="idle-t">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold tracking-[0.14em] text-fg-subtle" aria-label={t("The five products in the story")}>{PRODUCTS.map((p, i) => <li key={p} className="flex items-center gap-2">{i > 0 && <span aria-hidden className="text-line-strong">→</span>}<span title={t(ROLE[p])}>{p}</span></li>)}</ol>
          <h2 id="idle-t" className="mt-5 max-w-2xl text-[26px] font-semibold leading-tight tracking-tight md:text-[34px]">{t("Watch an agent overstep its authority, and a human contain it.")}</h2>
          <p className="mt-3 text-sm text-fg-muted">{t("≈ 1 minute")} · {t("12 real steps")} · {t("Simulated payments")} · <span className="text-review">{t("You confirm the quarantine")}</span></p>
          {phase === "idle" ? (
            <div className="mt-8"><button type="button" onClick={start} className="inline-flex min-h-[52px] items-center gap-2 rounded-lg bg-fg px-7 text-base font-semibold text-canvas transition hover:bg-white max-sm:w-full max-sm:justify-center">{t("Start the demonstration")}</button></div>
          ) : (
            <div className="mt-8 rounded-xl border border-review/40 bg-review-soft p-5 text-sm text-review" role="alertdialog" aria-labelledby="sw-t" aria-describedby="sw-d"><p id="sw-t" className="text-base font-semibold">{t("Start in a new session?")}</p>
              <p id="sw-d" className="mt-1 leading-relaxed text-fg-muted">{t("Your current session ({n} events, {amount} executed in simulation) will no longer be reachable from this browser; its data is removed by the cleanup job. The demonstration needs a clean session to tell its story.", { n: state?.events.length ?? 0, amount: brl(state?.executed.total_cents ?? 0) })}</p>
              <div className="mt-4 flex flex-wrap gap-2"><Button variant="reject" onClick={() => void begin(true)}>{t("Start in a new session")}</Button><Button variant="ghost" onClick={() => setPhase("idle")}>{t("Keep my session")}</Button></div></div>)}
        </section>)}

      {started && (<>
        <div className="mb-6" role="status" aria-live="polite">
          <div className="flex items-baseline justify-between gap-3 text-sm"><span className={`font-medium ${phase === "awaiting" ? "text-review" : phase === "failed" ? "text-deny" : phase === "finished" ? "text-fg" : "text-fg-muted"}`}>{t("{status} · {done} of 12 steps recorded", { status: statusLabel, done })}</span><span className="tabular-nums text-fg-subtle">{Math.round((done / 12) * 100)}%</span></div>
          <div className="mt-2 flex gap-1" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={12} aria-label={t("Steps completed")}>{STAGES.map((s) => { const v = st[s.n] ?? "pending"; const waiting = s.n === 9 && phase === "awaiting";
            return <div key={s.n} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${waiting ? "bg-review" : v === "done" ? "bg-accent" : v === "error" ? "bg-deny" : v === "running" ? "bg-accent/45" : "bg-surface-3"}`} />; })}</div>
        </div>

        {problem && <div className="mb-6 rounded-xl border border-deny/40 bg-deny-soft p-4 text-sm text-deny" role="alert"><div className="font-semibold">{ptext(problem.title)}</div><div className="mt-0.5 text-fg-muted">{ptext(problem.message)}</div>
          <div className="mt-3 flex flex-wrap gap-2">{problem.action !== "new_session" && <Button variant="secondary" onClick={retry}>{t(failedAt === -1 ? "Try the confirmation again" : "Retry this step")}</Button>}<Button variant="ghost" onClick={() => void begin(true)}>{t("Start over in a new session")}</Button></div></div>}

        <div className="grid gap-8 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div ref={stageRef} className="min-w-0 scroll-mt-4 lg:order-2">{phase === "finished" ? summary : phase === "awaiting" ? decision : current}</div>

          <aside className="min-w-0 lg:order-1 lg:sticky lg:top-4 lg:self-start" aria-label={t("The 12 steps")}>
            <h2 className="eyebrow mb-3 text-fg-subtle">{t("The 12 steps")}</h2>
            <ol className="relative">{STAGES.map((s) => { const v = st[s.n] ?? "pending"; const waiting = s.n === 9 && phase === "awaiting"; const isCur = s.n === cur; const open = v === "done" || v === "error" || !!det[s.n];
              const body = (<><Marker v={v} n={s.n} waiting={waiting} />
                <span className="min-w-0 flex-1"><span className={`block text-[13px] leading-snug ${v === "pending" && !waiting ? "text-fg-subtle" : isCur ? "font-semibold text-fg" : "text-fg"}`}>{t(s.title)}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-fg-subtle">{waiting ? <span className="text-review">{t("Paused for your decision")}</span> : v === "done" && sum[s.n] ? sum[s.n] : v === "running" ? <span className="text-accent-fg">{t("running")}</span> : v === "error" ? <span className="text-deny">{t("error")}</span> : <>{s.product === "HUMAN" ? t("Human authority") : s.product} · {t("pending")}</>}</span></span>
                <span className="sr-only">{t("status {v}", { v: t(waiting ? "waiting" : v) })}</span></>);
              return (<li key={s.n} aria-current={isCur ? "step" : undefined} className={`relative rounded-lg ${isCur ? (waiting ? "bg-review-soft" : "bg-surface-2") : ""}`}>
                {open ? <button type="button" onClick={() => setInsp(s.n)} className="flex w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-surface-2" aria-label={t("Inspect step {n}: {title}", { n: s.n, title: t(s.title) })}>{body}</button>
                  : <div className="flex items-start gap-3 px-2 py-2">{body}</div>}
              </li>); })}</ol>
            <div className="mt-4 space-y-1 border-t border-line px-2 pt-3 text-xs text-fg-subtle">
              <div>{fill(t("Executed (simulated): {amount} · {count} operation(s)"), { amount: <b className="font-medium text-fg-muted tabular-nums">{brl(state?.executed.total_cents ?? 0)}</b>, count: state?.executed.count ?? 0 })}</div>
              <div>{fill(t("Events recorded: {n} · trail {state}"), { n: <b className="font-medium text-fg-muted tabular-nums">{state?.events.length ?? 0}</b>, state: state ? (state.trail_intact ? t("intact") : t("ALTERED")) : "…" })}</div>
            </div>
          </aside>
        </div>
      </>)}

      <div className="mt-10 max-w-3xl">
        <Disclosure summary={t("What is real here")}>
          <ul className="list-disc space-y-1.5 pl-4 text-sm text-fg-muted"><li>{t("PASSPORT signing and revocation, SENTINEL decisions, detection and reconstruction are the real code on real recorded events.")}</li><li>{t("The agents in this story are deterministic fixtures, not LLMs.")}</li><li>{t("Payments are simulated; no real money moves.")}</li><li>{t("The test session of step 1 is separate from this session.")}</li><li>{t("The real-LLM agents run in demo A on the Command Center and in SANDBOX test 6.")}</li></ul>
          <div className="mt-3 flex flex-wrap gap-x-4 text-sm"><Link href="/immune" className="inline-block py-1.5 text-accent-fg underline underline-offset-2">IMMUNE →</Link><Link href="/blackbox" className="inline-block py-1.5 text-accent-fg underline underline-offset-2">BLACKBOX →</Link><Link href="/sandbox" className="inline-block py-1.5 text-accent-fg underline underline-offset-2">SANDBOX →</Link></div>
        </Disclosure>
      </div>

      <Drawer open={!!ins} onClose={closeInsp} title={ins ? t("Step {n} · {title}", { n: ins.n, title: t(ins.title) }) : ""} subtitle={ins ? `${ins.product === "HUMAN" ? t("Human authority") : ins.product} · ${t(ins.tag)}` : undefined}>
        {ins && <div className="space-y-5 text-sm">
          <div><div className="eyebrow text-fg-subtle">{t("What happens")}</div><p className="mt-1.5 leading-relaxed text-fg-muted">{t(ins.blurb)}</p></div>
          <div><div className="eyebrow text-fg-subtle">{t("Recorded result")}</div><div className="mt-1.5 leading-relaxed text-fg-muted">{det[ins.n] ?? (st[ins.n] === "error" ? <span className="text-deny">{t("This step stopped. Nothing after it was run.")}</span> : "—")}</div></div>
        </div>}
      </Drawer>
    </>
  );
}
