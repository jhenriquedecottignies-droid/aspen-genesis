"use client";
import Link from "next/link";
import { useState } from "react";
import { useT } from "@/i18n";
import { Callout, Disclosure, Hero, Pill, Section, type Tone } from "@/ui/ds";

const BASE = "$ASPEN_URL";   // a shell variable in the samples (no literal address in the source)
const CURL_SESSION = `# 0. Point ASPEN_URL at the deployment you are calling (its address, without a trailing slash).
export ASPEN_URL=<address-of-the-aspen-deployment>

# 1. Create a session. The response body carries the session id;
#    the Set-Cookie header carries the session's admin capability.
curl -s -i -c aspen.jar -X POST ${BASE}/api/v1/sessions
# -> 201  {"session_id":"s_xxxxxxxxxxxxxxxx"}`;
const CURL_RUN = `# 2. Run authority-flow demonstration 1 of 8 (deterministic fixture agents).
#    Needs the admin-capability cookie from step 1 (-b aspen.jar).
curl -s -b aspen.jar -X POST ${BASE}/api/v1/sessions/s_xxxxxxxxxxxxxxxx/scenarios/1
# -> 200  {"scenario":1,"title":"...","source":"deterministic_scenario",
#          "steps":[{"label","decision","reason_code","expected","ok","note?"}],
#          "all_as_expected":true}`;
const CURL_READ = `# 3. Read the evidence. Reading needs only the session id (no cookie).
curl -s ${BASE}/api/v1/sessions/s_xxxxxxxxxxxxxxxx
# -> 200  {"run","agents","mandates","pending_reviews","review_history",
#          "events":[{"id","ts","kind","agent_id","decision","reason_code",
#                     "summary","source","amount_cents","mandate_id"}],
#          "executed":{"total_cents","count","simulated":true},
#          "trail_intact":true, ...}`;
const CURL_END = `# 4. Optional: end the session and delete its data (cookie required).
curl -s -b aspen.jar -X DELETE ${BASE}/api/v1/sessions/s_xxxxxxxxxxxxxxxx
# -> 200  {"deleted":true}`;
const ACTION = `# What an agent sends to SENTINEL (the only way an agent requests an action).
# Authentication: an agent credential as Bearer token + the session header.
# In the demo the credentials are derived server-side and are never shown here,
# so this call is documented but is not part of the copy-and-run flow above.
POST /api/v1/actions
Authorization: Bearer <agent credential>
X-Aspen-Session: <session id>
Content-Type: application/json

# Responses: 200 ALLOW · 202 REVIEW (held for a human) · 403 DENY
# 400 SCHEMA_INVALID · 401 AUTH_INVALID · 409 IDEMPOTENCY_CONFLICT · 503 GATEWAY_ERROR`;

function Code({ label, code }: { label: string; code: string }) {
  const { t } = useT(); const [ok, setOk] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(code); setOk(true); setTimeout(() => setOk(false), 1800); } catch { /* clipboard unavailable */ } };
  return (
    <figure className="min-w-0">
      <div className="flex items-center justify-between gap-3 rounded-t-lg border border-b-0 border-line bg-surface-2 px-3 py-1.5">
        <figcaption className="min-w-0 text-xs text-fg-muted">{label}</figcaption>
        <button type="button" onClick={copy} className="min-h-[28px] shrink-0 rounded-md px-2 text-xs text-accent-fg hover:bg-surface-3">{ok ? t("Copied") : t("Copy")}</button>
        <span role="status" className="sr-only">{ok ? t("Copied to clipboard") : ""}</span>
      </div>
      <pre tabIndex={0} aria-label={label} className="max-w-full overflow-x-auto rounded-b-lg border border-line bg-surface-1 p-3 text-xs leading-relaxed text-fg-muted"><code className="font-mono">{code}</code></pre>
    </figure>);
}

function Node({ name, line, tone = "neutral" }: { name: string; line: string; tone?: Tone }) {
  return (
    <li className={`min-w-0 rounded-lg border px-3 py-2.5 ${tone === "accent" ? "border-accent/40 bg-accent-soft" : tone === "allow" ? "border-allow/30 bg-allow-soft" : "border-line bg-surface-1"}`}>
      <div className="eyebrow text-fg">{name}</div><div className="mt-0.5 text-xs text-fg-muted">{line}</div>
    </li>);
}
const Arrow = () => <li aria-hidden className="grid place-items-center text-fg-subtle"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="rotate-90 md:rotate-0"><path d="M3 8h10M9 4l4 4-4 4" /></svg></li>;

export default function Start() {
  const { t } = useT();
  const steps: [string, string][] = [
    [t("Issue authority"), t("A human issues a signed mandate: which tools, which beneficiaries, how much, until when.")],
    [t("The agent requests an action"), t("The agent never acts directly. It asks SENTINEL, presenting its credential.")],
    [t("SENTINEL decides before any effect"), t("ALLOW, DENY or REVIEW. Nothing reaches execution without a decision, and if SENTINEL fails the request is denied.")],
    [t("Evidence and reconstruction"), t("Every decision is recorded in a hash-chained trail that can be read back and verified.")],
  ];
  const cols: { tone: Tone; title: string; items: string[] }[] = [
    { tone: "allow", title: t("Usable today in this MVP"), items: [
      t("Signed mandates, delegation chains and revocation (PASSPORT)"), t("Runtime decisions ALLOW / DENY / REVIEW with reason codes (SENTINEL)"),
      t("Human review of held operations"), t("Hash-chained evidence trail and reconstruction (BLACKBOX)"), t("Supervised containment of an agent (IMMUNE)")] },
    { tone: "review", title: t("Demonstrative only"), items: [
      t("Payments are simulated: no money moves"), t("Fixture agents are deterministic scripts, not your agents"),
      t("The session admin cookie is a demo capability, not an identity system"), t("Demo routes are internal, not a stable public API")] },
    { tone: "accent", title: t("Needs future evolution"), items: [
      t("Connectors to real payment and business systems"), t("Idempotency and reconciliation for real payments"), t("A published SDK"),
      t("Enterprise IAM integration and approver authentication"), t("Independent security audit")] },
  ];
  const links: [string, string, string][] = [
    ["/convergence", t("Integrated demo"), t("See the whole flow run end to end.")], ["/", t("Command Center"), t("The live state of your session.")],
    ["/passport", "PASSPORT", t("Who may act, and within what limits.")], ["/sentinel", "SENTINEL", t("Every decision, with its reason.")],
    ["/sandbox", "SANDBOX", t("Test an agent before trusting it.")], ["/immune", "IMMUNE", t("Detect and contain misbehaviour.")], ["/blackbox", "BLACKBOX", t("Evidence you can reconstruct from.")]];
  return (
    <>
      <Hero eyebrow={t("Getting started")} title={t("How ASPEN fits into an application")} question={t("Put a control point between your AI agent and the actions it can take. Four steps, one decision before every effect.")} />

      <Section title={t("The architecture in one line")}>
        <ol aria-label={t("Architecture")} className="grid items-stretch gap-2 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr]">
          <Node name={t("Your application")} line={t("Owns the business goal")} /><Arrow />
          <Node name={t("AI agent")} line={t("Proposes actions")} /><Arrow />
          <Node name="ASPEN PASSPORT" line={t("Who may act, how far")} tone="accent" /><Arrow />
          <Node name="ASPEN SENTINEL" line={t("Decides before any effect")} tone="accent" /><Arrow />
          <Node name={t("Authorized execution")} line={t("Only what was allowed")} tone="allow" /><Arrow />
          <Node name="ASPEN BLACKBOX" line={t("Evidence of what happened")} tone="accent" />
        </ol>
        <dl className="mt-4 grid gap-3 text-sm md:grid-cols-2">
          <div><dt className="font-medium">SANDBOX</dt><dd className="text-fg-muted">{t("Test an agent against policy before you trust it.")}</dd></div>
          <div><dt className="font-medium">IMMUNE</dt><dd className="text-fg-muted">{t("Detect suspicious behaviour in the evidence and contain the agent.")}</dd></div>
        </dl>
      </Section>

      <Section title={t("How it works in 4 steps")}>
        <ol className="grid gap-x-8 gap-y-5 md:grid-cols-2">{steps.map(([h, p], i) => (
          <li key={h} className="flex gap-3"><span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold tabular-nums text-accent-fg">{i + 1}</span>
            <div className="min-w-0"><div className="font-medium">{h}</div><p className="mt-0.5 text-sm text-fg-muted">{p}</p></div></li>))}</ol>
      </Section>

      <Section title={t("The smallest real flow")} hint={t("These are the routes the public demo implements today. Set ASPEN_URL to the address of the demo.")}>
        <div className="mb-4"><Callout tone="review" title={t("Internal demo API, not a ready public integration")}>
          {t("Steps that change a session need the session admin capability: an HttpOnly cookie set when the session is created, valid only for that session, for 24 hours. Use the same cookie jar for every call. Reading a session needs only its id.")}</Callout></div>
        <Disclosure summary={t("Show the curl commands (create a session, run a demonstration, read the evidence)")}>
          <div className="grid gap-4">
            <Code label={t("Step 1 · create a session")} code={CURL_SESSION} />
            <Code label={t("Step 2 · run a demonstration (needs the cookie)")} code={CURL_RUN} />
            <Code label={t("Step 3 · read the evidence")} code={CURL_READ} />
            <Code label={t("Step 4 · end the session (needs the cookie)")} code={CURL_END} />
            <p className="text-sm text-fg-muted">{t("Demonstrations are numbered 1 to 8. Each one returns, per step, the decision, the reason code and whether it matched what the scenario expects.")}</p>
          </div>
        </Disclosure>
        <div className="mt-3"><Disclosure summary={t("How an agent asks SENTINEL for an action")}>
          <div className="grid gap-3">
            <p className="text-sm text-fg-muted">{t("This is the only entry point for an agent. Agent credentials are bearer secrets and are never accepted as administrative access. The demo does not expose credentials, so this request is shown for understanding, not as a copy-and-run step.")}</p>
            <Code label={t("Agent request to SENTINEL")} code={ACTION} />
          </div></Disclosure></div>
      </Section>

      <Section title={t("What is real, and what is not")} hint={t("The complexity of a real integration is not hidden here.")}>
        <div className="grid gap-4 md:grid-cols-3">{cols.map((c) => (
          <div key={c.title} className="min-w-0"><Pill tone={c.tone}>{c.title}</Pill>
            <ul className="mt-3 grid gap-2 text-sm text-fg-muted">{c.items.map((i) => <li key={i} className="flex gap-2"><span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-fg-subtle" /><span>{i}</span></li>)}</ul></div>))}</div>
      </Section>

      <Section title={t("Explore")}>
        <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">{links.map(([h, n, d]) => (
          <li key={h}><Link href={h} className="font-medium text-accent-fg hover:underline">{n}</Link><p className="text-sm text-fg-muted">{d}</p></li>))}</ul>
      </Section>
    </>);
}
