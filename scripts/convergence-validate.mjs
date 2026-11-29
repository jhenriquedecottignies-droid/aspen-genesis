// External validation of the SANDBOX / IMMUNE / BLACKBOX / integrated-demo additions (Order 012). Complements scripts/prod-validate.mjs (35 checks, unchanged).
// Isolated throwaway sessions, fictitious data, simulated payments only.  usage: node scripts/convergence-validate.mjs <base-url> [out.json]
import { writeFileSync } from "node:fs";
const BASE = process.argv[2] ?? "http://localhost:3100", OUT = process.argv[3];
// Cookie jar: the creating client holds each session's ADMIN CAPABILITY (HttpOnly cookie), exactly like a browser. Bodies are sent as JSON.
const LOCAL_IP = /localhost|127\.0\.0\.1/.test(BASE) ? `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}` : null;   // local runs get their own rate-limit bucket
const BYPASS = process.env.ASPEN_BYPASS ?? (process.env.ASPEN_BYPASS_FILE ? (await import("node:fs")).readFileSync(process.env.ASPEN_BYPASS_FILE, "utf8").trim() : null);   // Vercel Deployment Protection automation bypass (protected previews only)
const JAR = new Map(); const withJar = (init = {}) => { const h = { ...(init.headers ?? {}) }; if (JAR.size && !h.cookie) h.cookie = [...JAR].map(([k, v]) => `${k}=${v}`).join("; "); if (init.body && !h["content-type"]) h["content-type"] = "application/json"; if (LOCAL_IP && !h["x-forwarded-for"]) h["x-forwarded-for"] = LOCAL_IP; if (BYPASS) h["x-vercel-protection-bypass"] = BYPASS; return { ...init, headers: h }; };
const keep = (r) => { for (const c of r.headers.getSetCookie?.() ?? []) { const [kv] = c.split(";"); const i = kv.indexOf("="); if (i > 0) JAR.set(kv.slice(0, i).trim(), kv.slice(i + 1).trim()); } };
const R = [];
const call = async (path, init) => { const t0 = performance.now(); const r = await fetch(BASE + path, withJar(init)); keep(r); const ct = r.headers.get("content-type") ?? ""; const j = ct.includes("json") ? await r.json() : null; const txt = j ? null : await r.text(); return { status: r.status, j, txt, ms: Math.round(performance.now() - t0), h: r.headers }; };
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

// Order 014 controls: administrative capability, cross-site and content-type guards, alert integrity, session ending
const raw = async (path, init = {}) => { const r = await fetch(BASE + path, { ...init, headers: { ...(init.headers ?? {}), ...(BYPASS ? { "x-vercel-protection-bypass": BYPASS } : {}), ...(LOCAL_IP ? { "x-forwarded-for": LOCAL_IP } : {}) } });   // no cookie jar on purpose: this is the client WITHOUT the admin capability
   const j = (r.headers.get("content-type") ?? "").includes("json") ? await r.json().catch(() => null) : null; return { status: r.status, j }; };
const S2 = (await post("sessions")).j.session_id; for (const st of ["authority", "legit", "attempts"]) await post(`sessions/${S2}/convergence/${st}`);
const jb = (b) => JSON.stringify(b); const JH = { "content-type": "application/json" };
rec("ADMIN none", "mutation without the admin capability ⇒ 401 (the session id alone only reads)", (await raw(`/api/v1/sessions/${S2}/quarantine`, { method: "POST", headers: JH, body: jb({ agent_id: "agent-b" }) })).status === 401, "401");
rec("ADMIN read", "the session id alone can still read", (await raw(`/api/v1/sessions/${S2}/incident`)).status === 200, "200");
rec("CSRF site", "cross-site request refused even with the capability", (await call(`/api/v1/sessions/${S2}/quarantine`, { method: "POST", headers: { ...JH, "sec-fetch-site": "cross-site" }, body: jb({ agent_id: "agent-b" }) })).status === 403, "403");
rec("CSRF origin", "foreign Origin refused", (await call(`/api/v1/sessions/${S2}/quarantine`, { method: "POST", headers: { ...JH, origin: "https://evil.example" }, body: jb({ agent_id: "agent-b" }) })).status === 403, "403");
rec("CSRF type", "text/plain body refused (415)", (await call(`/api/v1/sessions/${S2}/quarantine`, { method: "POST", headers: { "content-type": "text/plain" }, body: jb({ agent_id: "agent-b" }) })).status === 415, "415");
const forged = await post(`sessions/${S2}/quarantine`, { agent_id: "agent-b", alert_id: "R5:agent-b:999999999" }); rec("ALERT forged", "invented alert id refused (422) and nothing revoked", forged.status === 422 && forged.j.error === "ALERT_NOT_FOUND", `${forged.status} ${forged.j?.error}`);
const del0 = await raw(`/api/v1/sessions/${S2}`, { method: "DELETE" }); rec("END no cap", "ending a session needs the capability", del0.status === 401, "401");
const del = await call(`/api/v1/sessions/${S2}`, { method: "DELETE" }); rec("END", "ending a session deletes it", del.status === 200 && (await get(`sessions/${S2}`)).status === 404, `${del.status} then 404`);
const bad = R.filter((x) => !x.ok); console.log(`\n${R.length - bad.length}/${R.length} passed`);
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, at: new Date().toISOString(), total: R.length, failed: bad.length, results: R }, null, 2));
process.exit(bad.length ? 1 : 0);
