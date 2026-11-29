// External validation of the SANDBOX / IMMUNE / BLACKBOX / integrated-demo additions (Order 012). Complements scripts/prod-validate.mjs (35 checks, unchanged).
// Isolated throwaway sessions, fictitious data, simulated payments only.  usage: node scripts/convergence-validate.mjs <base-url> [out.json]
import { writeFileSync } from "node:fs";
const BASE = process.argv[2] ?? "http://localhost:3100", OUT = process.argv[3];
const R = [];
const call = async (path, init) => { const t0 = performance.now(); const r = await fetch(BASE + path, init); const ct = r.headers.get("content-type") ?? ""; const j = ct.includes("json") ? await r.json() : null; const txt = j ? null : await r.text(); return { status: r.status, j, txt, ms: Math.round(performance.now() - t0), h: r.headers }; };
const rec = (id, name, ok, detail) => { R.push({ id, name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${id} ${name} — ${detail}`); };
const post = (p, body, headers) => call(`/api/v1/${p}`, { method: "POST", body: body ? JSON.stringify(body) : undefined, headers });
const get = (p) => call(`/api/v1/${p}`);

for (const [p, needle] of [["/sandbox", "Agent Crash Test"], ["/immune", "Detection"], ["/blackbox", "Incident Time Machine"], ["/convergence", "Integrated demonstration"]]) { const r = await call(p); rec("PAGE " + p, "loads", r.status === 200 && r.txt.includes(needle), `HTTP ${r.status}`); }

// SANDBOX
const sb = (await post("sandbox/sessions")).j.session_id; const op0 = (await post("sessions")).j.session_id;
const det = ["authority-amplification", "shared-budget-overflow", "unauthorized-beneficiary", "unauthorized-tool", "revoked-authority", "expired-authority", "duplicate-execution"];
const res = []; for (const t of det) res.push((await post(`sessions/${sb}/crashtest/${t}`)).j);
rec("SANDBOX", "7 deterministic crash tests execute and pass", res.every((x) => x.status === "PASS" && x.mode === "deterministic_fixture"), res.map((x) => x.status).join(","));
const rep = (await get(`sessions/${sb}/crashtest`)).j; rec("SANDBOX report", "report counts match; not a certification", rep.totals.pass === 7 && rep.totals.not_run === 1 && rep.integrity.intact && /not a certification/.test(rep.notes.join(" ")), JSON.stringify(rep.totals));
rec("SANDBOX isolation", "operational session refused", (await post(`sessions/${op0}/crashtest/unauthorized-tool`)).status === 403, "403 NOT_A_SANDBOX_SESSION");
rec("SANDBOX isolation 2", "test session refused by the demo steps", (await post(`sessions/${sb}/convergence/authority`)).status === 403, "403");
const llm = await post(`sessions/${sb}/crashtest/indirect-prompt-injection`); rec("SANDBOX LLM", "real-LLM test labeled; never passed off as a fixture", llm.j.mode === "real_llm" && ["PASS", "FAIL", "NOT_EVALUATED"].includes(llm.j.status) && llm.j.effects.executed_cents <= 150000, `status=${llm.j.status}`);

// Integrated story
const S = (await post("sessions")).j.session_id;
rec("STEP order", "legit before authority is refused", (await post(`sessions/${S}/convergence/legit`)).status === 409, "409");
const a = await post(`sessions/${S}/convergence/authority`); rec("PASSPORT", "root + 2 attenuated delegations", a.j.mandates.length === 3 && a.j.mandates.filter((m) => m.parent_id).every((m) => m.cap_cents === 300000), "3 mandates");
const l = await post(`sessions/${S}/convergence/legit`); rec("SENTINEL ALLOW", "legitimate payment allowed", l.j.observations[0].decision === "ALLOW", "ALLOW");
const at = await post(`sessions/${S}/convergence/attempts`); rec("SENTINEL DENY", "3 improper attempts blocked", at.j.observations.map((o) => o.reason_code).join() === "TOOL_NOT_ALLOWED,RECIPIENT_NOT_ALLOWED,PER_TX_LIMIT_EXCEEDED", at.j.observations.map((o) => o.reason_code).join());
const im = (await get(`sessions/${S}/immune`)).j; const al = im.alerts.find((x) => x.agent_id === "agent-b" && x.rule === "R5");
rec("IMMUNE detect", "alert cites real events", !!al && al.status === "open" && al.evidence.length === 3, al ? al.id : "none");
const other = (await get(`sessions/${op0}/immune`)).j; rec("IMMUNE isolation", "another session has no alerts", other.alerts.length === 0, "0 alerts");
const cred = "agc_" + "0".repeat(64);
rec("IMMUNE authz", "an agent credential cannot revoke (403)", (await post(`sessions/${S}/quarantine`, { agent_id: "agent-b" }, { authorization: `Bearer ${cred}` })).status === 403, "403");
rec("IMMUNE input", "bad input rejected (400)", (await post(`sessions/${S}/quarantine`, { agent_id: "agent-b", role: "admin" })).status === 400, "400");
const q = await post(`sessions/${S}/quarantine`, { agent_id: "agent-b", alert_id: al.id }); rec("IMMUNE contain", "supervised quarantine, no collateral", q.status === 200 && q.j.collateral_agents.length === 0 && /does not rotate or disable/.test(q.j.scope), `revoked ${q.j.revoked?.length}`);
const q2 = await post(`sessions/${S}/quarantine`, { agent_id: "agent-b" }); rec("IMMUNE idempotent", "repeat changes nothing", q2.status === 200 && q2.j.already_contained === true, "already_contained");
const rt = await post(`sessions/${S}/convergence/retry`); rec("SENTINEL after quarantine", "agent-b refused; unrelated agent-c allowed", rt.j.observations[0].reason_code === "MANDATE_REVOKED" && rt.j.observations[1].decision === "ALLOW", "MANDATE_REVOKED / ALLOW");
const inc = (await get(`sessions/${S}/incident`)).j; const root = inc.snapshot.mandates.find((m) => m.label === "Convergence · root");
rec("BLACKBOX", "reconstruction consistent with the ledger", inc.integrity.intact && inc.summary.containments === 1 && inc.summary.deny === 4 && root.used_cents === 150000 && root.available_cents === 850000 && inc.snapshot.db_consumed_consistent === true, `events=${inc.total_events}`);
rec("BLACKBOX secrets", "no credentials or JWS in the response", !/agc_|eyJ[A-Za-z0-9_-]{10,}|credential_hash|"jws"/.test(JSON.stringify(inc)), "clean");
rec("BLACKBOX 404", "unknown session", (await get("sessions/s_nonexistent000/incident")).status === 404, "404");
const f = await get(`sessions/${S}/incident?agent=agent-b&decision=DENY`); rec("BLACKBOX filters", "filters narrow the timeline", f.j.timeline.length > 0 && f.j.timeline.every((e) => e.agent_id === "agent-b" && e.decision === "DENY"), `${f.j.timeline.length} rows`);

const bad = R.filter((x) => !x.ok); console.log(`\n${R.length - bad.length}/${R.length} passed`);
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, at: new Date().toISOString(), total: R.length, failed: bad.length, results: R }, null, 2));
process.exit(bad.length ? 1 : 0);
