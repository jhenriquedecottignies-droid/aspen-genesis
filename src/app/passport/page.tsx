"use client";
import { useMemo, useState } from "react";
import { useT, currentLocale } from "@/i18n";
import { useSession, type Mandate } from "@/ui/session";
import { Callout, Disclosure, Drawer, Hero, Metric, MetricRow, Pill, Section, type Tone } from "@/ui/ds";
import { BudgetBar, EmptyState, Icon, KV, Mono, Notice, Skeleton, brl } from "@/ui/kit";

const ROLE: Record<string, string> = { "agent-a": "Fixture agent · procurement desk A", "agent-b": "Fixture agent · procurement desk B", "agent-c": "Fixture agent · procurement desk C",
  "procurement-llm": "Real LLM agent · interprets missions, requests delegation", "finance-llm": "Real LLM agent · executes delegated payments" };
const when = (iso: string) => new Date(iso).toLocaleString(currentLocale() === "en-US" ? "en-GB" : currentLocale(), { dateStyle: "short", timeStyle: "short" });
type Insp = { kind: "agent" | "mandate"; id: string } | null;
type St = { tone: Tone; label: string };

export default function Passport() {
  const { state } = useSession(); const { t } = useT();
  const [insp, setInsp] = useState<Insp>(null); const [allChains, setAllChains] = useState(false);
  const mandates = useMemo(() => state?.mandates ?? [], [state]);
  const byId = useMemo(() => new Map(mandates.map((m) => [m.id, m])), [mandates]);
  const name = (id: string) => state?.agents.find((a) => a.id === id)?.display_name ?? id;

  /** Effective state: revoked (itself or an ancestor, as SENTINEL enforces), expired, otherwise active. */
  const stateOf = (m: Mandate): St => {
    let cur: Mandate | undefined = m;
    while (cur) { if (cur.revoked) return cur.id === m.id ? { tone: "deny", label: t("Revoked") } : { tone: "deny", label: t("Revoked with its parent") }; cur = cur.parent_id ? byId.get(cur.parent_id) : undefined; }
    return new Date(m.expires_at) < new Date() ? { tone: "review", label: t("Expired") } : { tone: "allow", label: t("Active") };
  };
  const kids = (id: string) => mandates.filter((k) => k.parent_id === id);
  const roots = useMemo(() => mandates.filter((m) => !m.parent_id || !byId.has(m.parent_id)).slice().reverse(), [mandates, byId]);
  const shown = allChains ? roots : roots.slice(0, 3);
  const active = mandates.filter((m) => stateOf(m).tone === "allow").length;
  const ended = mandates.length - active;
  const delegated = mandates.filter((m) => m.parent_id).length;

  const Facts = ({ m }: { m: Mandate }) => (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr]">
      <div className="col-span-2 sm:col-span-1"><dt className="mb-1 text-xs text-fg-subtle">{m.parent_id ? t("Limit within the parent's budget") : t("Mandate budget")}</dt><dd><BudgetBar consumed={m.consumed_cents} cap={m.cap_cents} label={t("Mandate budget")} /></dd></div>
      <div><dt className="text-xs text-fg-subtle">{t("Per transaction")}</dt><dd className="font-semibold tabular-nums">{brl(m.per_tx_cents)}</dd></div>
      <div><dt className="text-xs text-fg-subtle">{t("Review above")}</dt><dd className="font-semibold tabular-nums">{brl(m.review_above_cents)}</dd></div>
      <div><dt className="text-xs text-fg-subtle">{t("Valid until")}</dt><dd className="font-semibold tabular-nums">{when(m.expires_at)}</dd></div>
    </dl>);

  const Node = ({ m, depth }: { m: Mandate; depth: number }) => {
    const s = stateOf(m); const parent = m.parent_id ? byId.get(m.parent_id) : undefined; const ch = kids(m.id);
    return (
      <li className={depth ? "relative mt-4 border-l border-line-strong pl-5 sm:pl-7" : "mt-4"}>
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><span className="text-base font-semibold">{name(m.agent_id)}</span><Pill tone={s.tone}>{s.label}</Pill>{parent ? <Pill tone="accent">{t("Delegated")}</Pill> : null}</div>
            <div className="mt-0.5 text-sm text-fg-muted">{m.label ?? t("authority")}{parent ? <span className="text-fg-subtle"> · {t("received from {agent}", { agent: name(parent.agent_id) })}</span> : null}</div>
          </div>
          <button type="button" onClick={() => setInsp({ kind: "mandate", id: m.id })} className="min-h-[32px] rounded-md px-2.5 text-sm text-accent-fg hover:bg-surface-2">{t("Inspect")}<span className="sr-only"> {name(m.agent_id)}</span></button>
        </div>
        <div className="mt-3"><Facts m={m} /></div>
        {ch.length > 0 && <ul>{ch.map((c) => <Node key={c.id} m={c} depth={depth + 1} />)}</ul>}
      </li>);
  };

  const agentRow = (a: { id: string; display_name: string; kind: string }) => {
    const mine = mandates.filter((m) => m.agent_id === a.id); const act = mine.filter((m) => stateOf(m).tone === "allow").length; const real = a.kind === "llm";
    const from = [...new Set(mine.filter((m) => m.parent_id && byId.get(m.parent_id)).map((m) => name(byId.get(m.parent_id!)!.agent_id)))];
    const to = [...new Set(mine.flatMap((m) => kids(m.id)).map((k) => name(k.agent_id)))];
    return (
      <li key={a.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4">
        <div className="min-w-0 max-w-xl">
          <div className="flex flex-wrap items-center gap-2"><span className="text-base font-semibold">{a.display_name}</span><Pill tone={real ? "accent" : "neutral"}>{real ? t("Real LLM agent") : t("Deterministic fixture")}</Pill></div>
          <p className="mt-0.5 text-sm text-fg-muted">{ROLE[a.id] ? t(ROLE[a.id]) : "—"}</p>
          {mine.length === 0
            ? <p className="mt-1 text-sm text-fg-subtle">{a.id === "finance-llm" ? t("Holds no authority of its own: it receives authority only through a PASSPORT delegation (Authority Flow).") : t("No mandates yet. Run a demonstration to issue one.")}</p>
            : <p className="mt-1 text-sm text-fg-subtle">{t("{n} mandates held, {a} active", { n: mine.length, a: act })}{from.length ? ` · ${t("receives authority from {agents}", { agents: from.join(", ") })}` : ""}{to.length ? ` · ${t("delegates to {agents}", { agents: to.join(", ") })}` : ""}</p>}
        </div>
        <button type="button" onClick={() => setInsp({ kind: "agent", id: a.id })} className="min-h-[32px] rounded-md px-2.5 text-sm text-accent-fg hover:bg-surface-2">{t("Inspect")}<span className="sr-only"> {a.display_name}</span></button>
      </li>);
  };

  const im = insp?.kind === "mandate" ? byId.get(insp.id) : undefined; const ia = insp?.kind === "agent" ? state?.agents.find((a) => a.id === insp.id) : undefined;
  const Sub = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="mb-5"><h3 className="mb-1.5 text-sm font-semibold">{title}</h3>{children}</div>;
  const Chips = ({ items }: { items: string[] }) => items.length ? <div className="flex flex-wrap gap-1.5">{items.map((x) => <code key={x} className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-xs text-fg-muted">{x}</code>)}</div> : <span className="text-sm text-fg-subtle">{t("none")}</span>;
  const MandateDetail = ({ m }: { m: Mandate }) => { const s = stateOf(m); return (<>
    <Sub title={t("Identity")}><dl><KV k={t("Agent")}>{name(m.agent_id)}</KV><KV k={t("Agent id")}><Mono>{m.agent_id}</Mono></KV><KV k={t("Mandate id")}><Mono>{m.id}</Mono></KV><KV k={t("Parent mandate")}>{m.parent_id ? <Mono>{m.parent_id}</Mono> : t("Root: issued from the human authority")}</KV></dl></Sub>
    <Sub title={t("Permission")}><div className="mb-3"><div className="mb-1 text-xs text-fg-subtle">{t("Permitted tools")}</div><Chips items={m.tools} /></div><div><div className="mb-1 text-xs text-fg-subtle">{t("Permitted beneficiaries")}</div><Chips items={m.recipients} /></div></Sub>
    <Sub title={t("Financial authority")}><dl><KV k={t("Budget cap")}>{brl(m.cap_cents)}</KV><KV k={t("Per transaction")}>{brl(m.per_tx_cents)}</KV><KV k={t("Review above")}>{brl(m.review_above_cents)}</KV></dl></Sub>
    <Sub title={t("Consumption")}><BudgetBar consumed={m.consumed_cents} cap={m.cap_cents} label={t("Mandate budget")} /></Sub>
    <Sub title={t("Validity and revocation")}><dl><KV k={t("State")}>{s.label}</KV><KV k={t("Valid until")}>{when(m.expires_at)}</KV></dl></Sub>
    <Sub title={t("Signature")}><dl><KV k={t("Algorithm")}>{m.alg}</KV><KV k={t("Fingerprint")}><Mono>{m.fingerprint}</Mono></KV></dl></Sub>
    <Disclosure summary={t("Full mandate (JSON)")}><pre className="max-h-80 overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-fg-muted">{JSON.stringify(m, null, 2)}</pre></Disclosure></>); };

  return (
    <>
      <Hero eyebrow={t("ASPEN PASSPORT · Identity & Authority")} title="PASSPORT" question={t("Who can act, and how far?")} />
      {!state ? <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div> : state.agents.length === 0 ? <EmptyState title={t("No agents registered")} /> : (<>
        <MetricRow cols={4}>
          <Metric label={t("Agents")} value={state.agents.length} />
          <Metric label={t("Active mandates")} value={active} tone={active ? "allow" : "neutral"} />
          <Metric label={t("Delegated mandates")} value={delegated} tone={delegated ? "accent" : "neutral"} />
          <Metric label={t("Revoked or expired")} value={ended} tone={ended ? "review" : "neutral"} />
        </MetricRow>
        <div className="mt-8" />
        <Section title={t("Agents")}><ul className="divide-y divide-line border-y border-line">{state.agents.map(agentRow)}</ul></Section>
        <Section title={t("Authority chains")} hint={t("Delegated limits are carved out of the root budget: they are never added to it.")}>
          {roots.length === 0 ? <Callout title={t("No authority has been issued yet")}>{t("Run a demonstration to issue one.")}</Callout> : (<>
            <div className="space-y-8">{shown.map((r) => (
              <div key={r.id}>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-sm text-fg-muted"><Icon.user />{t("Human authority (this demo session)")}</div>
                <ul className="border-l border-line-strong pl-5 sm:pl-7"><Node m={r} depth={0} /></ul>
              </div>))}</div>
            {roots.length > 3 && <button type="button" onClick={() => setAllChains((v) => !v)} className="mt-5 min-h-[32px] rounded-md px-2.5 text-sm text-accent-fg hover:bg-surface-2">{allChains ? t("Show only the latest chains") : t("Show all {n} chains", { n: roots.length })}</button>}</>)}
        </Section>
        <Notice>{t("Limitation: in this prototype the human authority is the session itself and agent credentials are bearer secrets (proof-of-possession is on the FLIP 02 roadmap). Revocation is demonstrated in scenario 7 and flow 5.")}</Notice>
      </>)}
      <Drawer open={!!(im || ia)} onClose={() => setInsp(null)} title={im ? `${name(im.agent_id)} · ${im.label ?? t("authority")}` : ia?.display_name ?? ""} subtitle={im ? t("Mandate details") : t("Agent details")}>
        {im && <MandateDetail m={im} />}
        {ia && (<>
          <Sub title={t("Identity")}><dl><KV k={t("Agent id")}><Mono>{ia.id}</Mono></KV><KV k={t("Issuer")}>ASPEN PASSPORT</KV><KV k={t("Owner")}>{t("Human authority (this demo session)")}</KV><KV k={t("Role")}>{ROLE[ia.id] ? t(ROLE[ia.id]) : "—"}</KV><KV k={t("Credential")}>{t("per-agent bearer · only its hash is stored")}</KV></dl></Sub>
          <Sub title={t("Mandates held")}>{mandates.filter((m) => m.agent_id === ia.id).length === 0 ? <span className="text-sm text-fg-subtle">{t("none")}</span> :
            <ul className="divide-y divide-line">{mandates.filter((m) => m.agent_id === ia.id).slice().reverse().map((m) => (<li key={m.id} className="flex items-center justify-between gap-3 py-2"><div className="min-w-0 text-sm"><div>{m.label ?? t("authority")} <span className="text-fg-subtle">· {brl(m.cap_cents)}</span></div><Mono>{m.id}</Mono></div><div className="flex shrink-0 items-center gap-2"><Pill tone={stateOf(m).tone}>{stateOf(m).label}</Pill><button type="button" onClick={() => setInsp({ kind: "mandate", id: m.id })} className="min-h-[32px] rounded-md px-2 text-sm text-accent-fg hover:bg-surface-2">{t("Inspect")}</button></div></li>))}</ul>}</Sub>
        </>)}
      </Drawer>
    </>
  );
}
