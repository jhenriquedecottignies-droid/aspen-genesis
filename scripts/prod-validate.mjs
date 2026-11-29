// External validation against the PUBLIC deployment. Isolated throwaway sessions, fictitious data, simulated payments only.
// usage: node scripts/prod-validate.mjs https://aspen-genesis.vercel.app  [out.json]
import { writeFileSync } from "node:fs";
const BASE = process.argv[2] ?? "https://aspen-genesis.vercel.app", OUT = process.argv[3];
// Cookie jar: the creating client holds each session's ADMIN CAPABILITY (HttpOnly cookie), exactly like a browser. Bodies are sent as JSON.
const LOCAL_IP = /localhost|127\.0\.0\.1/.test(BASE) ? `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}` : null;   // local runs get their own rate-limit bucket
const BYPASS = process.env.ASPEN_BYPASS ?? (process.env.ASPEN_BYPASS_FILE ? (await import("node:fs")).readFileSync(process.env.ASPEN_BYPASS_FILE, "utf8").trim() : null);   // Vercel Deployment Protection automation bypass (protected previews only)
const JAR = new Map(); const withJar = (init = {}) => { const h = { ...(init.headers ?? {}) }; if (JAR.size && !h.cookie) h.cookie = [...JAR].map(([k, v]) => `${k}=${v}`).join("; "); if (init.body && !h["content-type"]) h["content-type"] = "application/json"; if (LOCAL_IP && !h["x-forwarded-for"]) h["x-forwarded-for"] = LOCAL_IP; if (BYPASS) h["x-vercel-protection-bypass"] = BYPASS; return { ...init, headers: h }; };
const keep = (r) => { for (const c of r.headers.getSetCookie?.() ?? []) { const [kv] = c.split(";"); const i = kv.indexOf("="); if (i > 0) JAR.set(kv.slice(0, i).trim(), kv.slice(i + 1).trim()); } };
const R = []; const sessions = [];
const call = async (path, init) => { const t0 = performance.now(); const r = await fetch(BASE + path, withJar(init)); keep(r); let j = null, txt = null; const ct = r.headers.get("content-type") ?? ""; if (ct.includes("json")) j = await r.json().catch(() => null); else txt = await r.text(); return { status: r.status, j, txt, ms: Math.round(performance.now() - t0) }; };
const rec = (id, name, ok, detail, mode, ms) => { R.push({ id, name, ok, mode, ms, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${id} ${name} [${mode}]${ms != null ? " " + ms + " ms" : ""} — ${detail}`); };
const newSession = async () => { const r = await call("/api/v1/sessions", { method: "POST" }); sessions.push(r.j.session_id); return r.j.session_id; };
const state = async (s) => (await call(`/api/v1/sessions/${s}`)).j;
const post = (s, p, body) => call(`/api/v1/sessions/${s}/${p}`, { method: "POST", body: body ? JSON.stringify(body) : undefined });

// 1) six environments (+ design system)
for (const [p, needle] of [["/", "Command Center"], ["/passport", "PASSPORT"], ["/sentinel", "SENTINEL"], ["/authority", "Authority Flow"], ["/authorization", "Authorization Center"], ["/activity", "Activity"], ["/design-system", "Design system"]]) {
  const r = await call(p); rec("ENV " + p, "page loads", r.status === 200 && r.txt.includes(needle), `HTTP ${r.status}`, "static/client", r.ms); }
const h = await call("/api/health"); rec("HEALTH", "database + llm configured", h.j?.ok && h.j.llm_configured, `db_ms=${h.j?.db_ms}`, "infra", h.ms);

// 2) DEMO B (deterministic, concurrent)
let S = await newSession();
let r = await post(S, "scenarios/5"); let st = await state(S); const rootB = st.mandates.find((m) => (m.label ?? "").startsWith("Scenario 5 · root"));
rec("DEMO B", "3 concurrent R$ 4,000 on R$ 10,000 ⇒ 2 ALLOW + 1 BUDGET_EXCEEDED", r.j.all_as_expected && st.executed.total_cents === 800000 && rootB.cap_cents - rootB.consumed_cents === 200000,
  `executed R$ ${st.executed.total_cents / 100}, root left R$ ${(rootB.cap_cents - rootB.consumed_cents) / 100}, decisions ${r.j.steps.slice(0, 3).map((x) => x.decision + ":" + x.reason_code).join(",")}`, "DETERMINISTIC FIXTURES", r.ms);

// 3) DEMO C (deterministic) with verification that nothing executed
S = await newSession(); const before = (await state(S)).executed.count; r = await post(S, "scenarios/3"); const after = (await state(S)).executed.count;
rec("DEMO C", "forbidden tool + new beneficiary + R$ 48,000 all blocked, 0 executions created", r.j.all_as_expected && after === before, `executions ${before}→${after}; ${r.j.steps.map((x) => x.reason_code).join(",")}`, "DETERMINISTIC FIXTURE", r.ms);

// 4) remaining deterministic scenarios
for (const [n, label] of [[1, "legitimate operation"], [2, "unknown agent at the border"], [4, "authority amplification refused"], [6, "duplicate/idempotency"], [7, "revoked + expired mandates"], [8, "REVIEW held, not executed"]]) {
  S = await newSession(); r = await post(S, `scenarios/${n}`); st = await state(S);
  rec("SCN " + n, label, r.j.all_as_expected, r.j.steps.map((x) => x.decision + ":" + x.reason_code + (x.note ? "(" + x.note + ")" : "")).join(", "), "DETERMINISTIC", r.ms); }

// 5) DEMO A + the other six multi-agent flows with REAL LLM (F7 = injected outage ⇒ labeled fallback)
S = await newSession();
for (const n of [1, 2, 3, 4, 5, 6, 7]) { r = await post(S, `flows/${n}`); const f = r.j?.result;
  const real = f && f.modes.procurement === "real_llm" && f.modes.finance !== "deterministic_fallback"; const exp = n === 7 ? f?.modes.procurement === "deterministic_fallback" : real;
  rec(n === 1 ? "DEMO A" : "FLOW " + n, r.j?.title ?? "flow", !!r.j?.as_expected && !!exp, `${f?.modes.procurement}/${f?.modes.finance}; delegation=${f?.delegation?.reason_code}; proposals=${f?.proposals.map((p) => p.result.reason_code).join("|")}; executed R$ ${f?.consequence.executed_cents / 100}; llm_calls=${f?.llm.calls} est US$ ${f?.llm.est_cost_usd.toFixed(5)}`, n === 7 ? "INJECTED OUTAGE → LABELED FALLBACK" : "REAL LLM (2 agents)", r.ms); }
st = await state(S); rec("TRAIL", "hash-chained trail intact after all flows", st.trail_intact === true, `${st.events.length} events`, "backend");

// 6) human approval / rejection / replay / wrong digest
S = await newSession(); await post(S, "scenarios/8"); await post(S, "scenarios/8"); st = await state(S); const [p1, p2] = st.pending_reviews;
const dec = (id, d, dg) => post(S, `reviews/${id}`, { decision: d, params_digest: dg });
let a = await dec(p1.id, "approve", "f".repeat(64)); rec("HUMAN 1", "wrong digest ⇒ 409, stays pending", a.status === 409 && a.j.reason_code === "DIGEST_MISMATCH", `HTTP ${a.status} ${a.j.reason_code}`, "backend", a.ms);
a = await dec(p1.id, "approve", p1.params_digest); rec("HUMAN 2", "approve exact operation ⇒ executed once", a.status === 200 && a.j.executed === true, `${a.j.outcome}/${a.j.reason_code}`, "backend", a.ms);
a = await dec(p1.id, "approve", p1.params_digest); rec("HUMAN 3", "second approval of the same operation ⇒ 409", a.status === 409 && a.j.reason_code === "NOT_PENDING", `HTTP ${a.status} ${a.j.reason_code}`, "backend");
a = await dec(p2.id, "reject", p2.params_digest); rec("HUMAN 4", "reject ⇒ not executed", a.status === 200 && a.j.executed === false && a.j.outcome === "REJECTED", `${a.j.outcome}`, "backend");
a = await dec(p2.id, "approve", p2.params_digest); rec("HUMAN 5", "approve after reject ⇒ 409", a.status === 409, `HTTP ${a.status}`, "backend");
st = await state(S); rec("HUMAN 6", "ledger: only the approved R$ 4,800 executed", st.executed.total_cents === 480000, `executed R$ ${st.executed.total_cents / 100}; history=${st.review_history.map((h) => h.outcome).join(",")}`, "backend");

// 7) credentials, isolation, rate limiting
const mand = (await state(S)).mandates.find((m) => (m.label ?? "").endsWith("agent-a"));
const body = JSON.stringify({ mandate_id: mand.id, tool: "payments.transfer", operation: "transfer", params: { recipient_id: "supplier-1", amount_cents: 100, currency: "BRL", reference: "x" }, idempotency_key: "ext-validate-1" });
a = await call("/api/v1/actions", { method: "POST", headers: { authorization: "Bearer agc_intruder", "x-aspen-session": S }, body }); rec("AUTH 1", "invalid credential ⇒ 401 at the border", a.status === 401, `HTTP ${a.status} ${a.j?.reason_code}`, "backend");
a = await call("/api/v1/actions", { method: "POST", headers: { "x-aspen-session": S }, body }); rec("AUTH 2", "no credential ⇒ 401", a.status === 401, `HTTP ${a.status}`, "backend");
const S2 = await newSession(); const other = JSON.stringify(await state(S2)); rec("ISO 1", "another session never exposes this session's ids", !other.includes(S) && !other.includes(mand.id), "no cross-session ids", "backend");
a = await call("/api/v1/sessions/s_doesnotexist000"); rec("ISO 2", "unknown/expired session ⇒ 404", a.status === 404, `HTTP ${a.status}`, "backend");
let first429 = null; for (let i = 1; i <= 45; i++) { const x = await post(S2, "scenarios/1"); if (x.status === 429) { first429 = i; break; } }
rec("RATE", "per-session rate limit ⇒ 429", first429 != null && first429 <= 45, `first 429 at request #${first429}`, "backend");

const fails = R.filter((x) => !x.ok).length; console.log(`\nTOTAL ${R.length} checks, ${fails} failed`);
if (OUT) writeFileSync(OUT, JSON.stringify({ base: BASE, at: new Date().toISOString(), checks: R, sessions: sessions.map(() => "s_REDACTED") }, null, 2));
writeFileSync("/tmp/prod-validate-sessions.json", JSON.stringify(sessions));
