"use client";
import { useState } from "react";
import { useT } from "@/i18n";
import { useImmune, type QResult } from "@/ui/immune";
import { ContainmentMap } from "@/ui/containment";
import { classify } from "@/ui/errors";
import { Button, Notice, Skeleton, REASON } from "@/ui/kit";
import { Callout, Disclosure, Hero, Metric, MetricRow, Panel, Pill, Section, type Tone } from "@/ui/ds";

/** Renders a translated sentence containing "{agent}" with the agent id in bold. */
function WithAgent({ text, agent }: { text: string; agent: string }) { const [a, b] = text.split("{agent}"); return <>{a}<b>{agent}</b>{b}</>; }

export default function Immune() {
  const { t } = useT();
  const { data, err, busy, contain } = useImmune();
  const [armed, setArmed] = useState<string | null>(null); const [last, setLast] = useState<{ agent: string; r: QResult } | null>(null); const [pending, setPending] = useState<string | null>(null);
  const act = async (agent: string, alert_id?: string, include_shared?: boolean) => { setPending(agent); try { const r = await contain(agent, { alert_id, include_shared }); setArmed(null); if (r) setLast({ agent, r }); } finally { setPending(null); } };
  const contained = data?.posture.filter((p) => p.containment) ?? [];
  const msg = (l: { agent: string; r: QResult }) => {
    const r = l.r;
    if (r.http === 200) {
      if (r.already_contained) return t("{agent} was already contained; nothing changed.", { agent: l.agent });
      const ids = r.evidence?.event_ids.map((i) => "#" + i).join(", ") ?? "";
      const base = t((r.evidence?.event_ids.length ?? 0) > 1 ? "{agent}: revoked {n} mandate(s); recorded as events {ids}." : "{agent}: revoked {n} mandate(s); recorded as event {ids}.", { agent: l.agent, n: r.revoked?.reduce((s, x) => s + x.cascade, 0) ?? 0, ids });
      const shared = r.skipped_shared?.length ? " " + t("Shared authority left untouched: {list}.", { list: r.skipped_shared.map((s) => s.label ?? s.id.slice(0, 8)).join(", ") }) : "";
      const coll = r.collateral_agents?.length ? " " + t("Collateral (confirmed): {list}.", { list: r.collateral_agents.join(", ") }) : "";
      return base + shared + coll;
    }
    if (r.error === "SHARED_AUTHORITY_REQUIRES_CONFIRMATION") return t("{agent} holds authority shared with other agents ({list}). Revoking it would stop them too, so nothing was changed.", { agent: l.agent, list: r.skipped_shared?.flatMap((s) => s.shared_with).join(", ") ?? "" });
    const p = classify(r.http, { error: r.error, message: r.message }); return `${t(p.title)}. ${t(p.message)}`;
  };
  const isShared = (l: { r: QResult }) => l.r.error === "SHARED_AUTHORITY_REQUIRES_CONFIRMATION";
  const lastTone: Tone = !last ? "neutral" : last.r.http === 200 ? "neutral" : isShared(last) ? "review" : "deny";
  const lastTitle = !last ? "" : last.r.http === 200 ? (last.r.already_contained ? t("No change") : t("Containment recorded")) : isShared(last) ? t("Containment not applied: your confirmation is needed") : t("Containment unsuccessful");
  /** Lifecycle of one alert, in plain words. Never shows "completed" unless the backend recorded it. */
  const stateOf = (a: NonNullable<typeof data>["alerts"][number]): [Tone, string] => {
    const p = data?.posture.find((x) => x.agent_id === a.agent_id);
    if (pending === a.agent_id) return ["accent", t("Containment requested")];
    if (a.status === "after_containment") return ["deny", t("Attempt after containment")];
    if (a.status === "contained") return p?.containment?.status === "partial" ? ["review", t("Containment partial")] : ["allow", t("Containment completed")];
    if (last && last.agent === a.agent_id && last.r.http !== 200 && !isShared(last)) return ["deny", t("Containment unsuccessful")];
    if (last && last.agent === a.agent_id && isShared(last)) return ["review", t("Containment not applied")];
    if (armed === a.id) return ["review", t("Awaiting your confirmation")];
    return ["review", t("Alert detected")];
  };
  const alerts = [...(data?.alerts ?? [])].sort((x, y) => Number(y.status === "open") - Number(x.status === "open"));
  return (
    <>
      <Hero eyebrow={t("ASPEN · IMMUNE")} title={t("Detection & Containment")} question={t("Is there a threat and what can we do?")} />
      {err && <div className="mb-6"><Notice tone="review">{t(err)}</Notice></div>}
      {!data ? <Skeleton className="h-64" /> : (<>
        {last && <div className="mb-6" role={lastTone === "neutral" ? "status" : "alert"}><Callout tone={lastTone} title={lastTitle}>{msg(last)}</Callout></div>}

        {alerts.length === 0 ? (
          <Section>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><Pill>{t("No violation detected by the monitored rules")}</Pill>
              <span className="text-sm text-fg-muted">{t("{events} events checked against {rules} fixed rules.", { events: data.counts.events, rules: data.rules.length })}</span></div>
            <p className="mt-3 text-sm text-fg-subtle">{t("Run the Agent Crash Test or the integrated demonstration to generate real events; refused-but-ordinary requests (such as an exhausted budget) never raise alerts.")}</p>
          </Section>
        ) : (<>
          <Section><MetricRow cols={3}>
            <Metric label={t("Alerts")} value={data.counts.alerts} tone="review" hint={t("{n} open", { n: data.counts.open_alerts })} />
            <Metric label={t("Policy violations")} value={data.counts.violations} hint={t("refusals that break policy")} />
            <Metric label={t("Quarantines")} value={data.counts.quarantines} tone={data.counts.quarantines ? "allow" : "neutral"} hint={t("recorded in BLACKBOX")} />
          </MetricRow></Section>
          <Section title={t("Alerts")}>
            <ul className="space-y-4">{alerts.map((a) => { const [tone, label] = stateOf(a); const p = data.posture.find((x) => x.agent_id === a.agent_id); const active = p?.mandates.filter((m) => !m.revoked) ?? [];
              return (
              <li key={a.id}><Panel tone={a.status === "open" ? (a.severity === "high" ? "deny" : "review") : "neutral"}>
                <div className="flex flex-wrap items-center justify-between gap-3"><Pill tone={tone}>{label}</Pill><span className="text-xs text-fg-subtle">{t(a.severity)} · {a.rule}</span></div>
                <h3 className="mt-3 text-lg font-semibold tracking-tight">{t(a.title)}</h3>
                <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
                  <div><dt className="text-xs text-fg-subtle">{t("Agent involved")}</dt><dd className="font-mono text-fg">{a.agent_id}</dd></div>
                  <div><dt className="text-xs text-fg-subtle">{t("Rule triggered")}</dt><dd className="text-fg-muted">{a.rule} · {a.reasons.map((r) => t(REASON[r]?.label ?? r)).join(" · ")}</dd></div>
                  <div><dt className="text-xs text-fg-subtle">{t("Authority affected")}</dt><dd className={active.length ? "text-review" : "text-fg-muted"}>{p ? (active.length ? t("{n} mandate(s) still active", { n: active.length }) : t("No active mandate")) : "—"}{p?.mandates.some((m) => m.shared) ? ` · ${t("holds shared authority")}` : ""}</dd></div>
                </dl>
                {a.status === "open" && (armed === a.id ? (
                  <div className="mt-4 rounded-lg border border-review/40 bg-review-soft p-4 text-sm text-review"><p><WithAgent agent={a.agent_id} text={t("Quarantine {agent}? This revokes the mandates it holds in this session (and what was delegated from them). It does not disable the agent's credential or anything outside ASPEN. A signal is not proof of intent.")} /></p>
                    <div className="mt-3 flex gap-2"><Button variant="reject" busy={busy} onClick={() => act(a.agent_id, a.id)}>{t("Confirm quarantine")}</Button><Button variant="ghost" onClick={() => setArmed(null)}>{t("Cancel")}</Button></div></div>
                ) : <div className="mt-4"><Button variant="secondary" onClick={() => setArmed(a.id)}>{t("Review & quarantine…")}</Button></div>)}
                {last && last.agent === a.agent_id && isShared(last) && <div className="mt-3"><Button variant="reject" busy={busy} onClick={() => act(a.agent_id, undefined, true)}>{t("Also revoke shared authority (stops {list})", { list: last.r.skipped_shared?.flatMap((s) => s.shared_with).join(", ") ?? "" })}</Button></div>}
                <div className="mt-3 text-xs text-fg-subtle">{t("Evidence: events {ids}", { ids: a.evidence.map((i) => `#${i}`).join(", ") })}</div>
              </Panel></li>); })}</ul>
          </Section>
        </>)}

        {contained.length > 0 && <Section title={t("Containment outcome")}><div className="space-y-4">{contained.map((p) => <ContainmentMap key={p.agent_id} agent={p.agent_id} />)}</div></Section>}

        <Section title={t("Agents")}>
          <ul className="divide-y divide-line border-y border-line">{data.posture.map((p) => (
            <li key={p.agent_id} className="py-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-fg">{p.agent_id}</span>
              {p.containment?.status === "complete" ? <Pill tone="allow">{t("quarantined")}</Pill> : p.containment?.status === "partial" ? <Pill tone="review">{t("partial: shared authority left active")}</Pill> : p.violations > 0 ? <Pill tone="review">{t("{n} violation(s)", { n: p.violations })}</Pill> : <Pill>{t("clear")}</Pill>}</div>
              <div className="mt-1 text-xs text-fg-subtle">{t("{n} mandate(s): {active} active · {revoked} revoked", { n: p.mandates.length, active: p.active_mandates, revoked: p.mandates.filter((m) => m.revoked).length })}{p.mandates.some((m) => m.shared) ? ` · ${t("holds shared authority")}` : ""}</div>
              {p.containment && p.issued_after_containment > 0 && <div className="mt-1 text-xs text-fg-subtle">{t("{n} active mandate(s) were issued after the containment (they do not change its classification).", { n: p.issued_after_containment })}</div>}
              {p.active_mandates > 0 && p.containment?.status !== "complete" || (p.containment && p.issued_after_containment > 0) ? (armed === "p:" + p.agent_id ? (
                <div className="mt-2 rounded-lg border border-review/40 bg-review-soft p-3 text-sm text-review"><p><WithAgent agent={p.agent_id} text={t("Manual quarantine of {agent} (no alert required).")} /></p><div className="mt-2 flex gap-2"><Button variant="reject" busy={busy} onClick={() => act(p.agent_id)}>{t("Confirm")}</Button><Button variant="ghost" onClick={() => setArmed(null)}>{t("Cancel")}</Button></div></div>
              ) : <button type="button" className="mt-1 inline-block min-h-[28px] py-1 text-sm text-fg-muted underline underline-offset-2 hover:text-fg" onClick={() => setArmed("p:" + p.agent_id)}>{t("Quarantine…")}</button>) : null}
              {last && last.agent === p.agent_id && isShared(last) && !alerts.some((a) => a.agent_id === p.agent_id) && <div className="mt-2"><Button variant="reject" busy={busy} onClick={() => act(p.agent_id, undefined, true)}>{t("Also revoke shared authority (stops {list})", { list: last.r.skipped_shared?.flatMap((s) => s.shared_with).join(", ") ?? "" })}</Button></div>}
            </li>))}</ul>
        </Section>

        <Section>
          <Disclosure summary={t("Rules and limits of this detection")}>
            <div className="space-y-5 text-sm">
              <div><div className="eyebrow text-fg-subtle">{t("Rules (fixed, public)")}</div><ul className="mt-2 space-y-1.5 text-fg-muted">{data.rules.map((r) => <li key={r.id}><b className="text-fg">{r.id}</b> · {t(r.description)}</li>)}</ul>
                <p className="mt-2 text-xs text-fg-subtle">{t("{n} min", { n: data.window_minutes })} · {t("per agent, per rule")}</p></div>
              <div><div className="eyebrow text-fg-subtle">{t("Limits of this detection")}</div><ul className="mt-2 list-disc space-y-1.5 pl-4 text-fg-muted">{data.notes.map((n) => <li key={n}>{t(n)}</li>)}</ul></div>
            </div>
          </Disclosure>
        </Section>
      </>)}
    </>
  );
}
