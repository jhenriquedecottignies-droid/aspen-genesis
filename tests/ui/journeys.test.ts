import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Browser, Page, uiEnabled, sleep, UI_BASE } from "./cdp";
import postgres from "postgres";

/**
 * UI journey tests (Order 014). They drive a real Chrome against a RUNNING ASPEN server and are skipped unless ASPEN_UI_BASE is set:
 *   pnpm build && pnpm start -p 3102 &   ASPEN_UI_BASE=http://localhost:3102 pnpm exec vitest run tests/ui
 * Every assertion that concerns a security or evidence claim is cross-checked against the backend (HTTP), not only against what the page says.
 */
const T = 120_000;
let browser: Browser; let llmConfigured = false;
const SEED_PREP = `(async () => { const J = {"content-type":"application/json"}; window.__p = (u, b) => fetch("/api/v1/" + u, { method: "POST", headers: b ? J : undefined, body: b ? JSON.stringify(b) : undefined }).then(async (r) => ({ status: r.status, ...(await r.json().catch(() => ({}))) })); window.__g = (u) => fetch("/api/v1/" + u).then((r) => r.json()); return 1; })()`;
async function newSessionIn(p: Page, steps: string[] = []) {   // creates a session THROUGH the page so the browser holds its admin capability
  await p.goto("/privacy"); await p.eval(SEED_PREP);
  const run = await p.eval<string>(`(async () => { const s = (await window.__p("sessions")).session_id; for (const st of ${JSON.stringify(steps)}) await window.__p("sessions/" + s + "/convergence/" + st); localStorage.setItem("aspen_run", s); localStorage.setItem("aspen_onboarded", "1"); return s; })()`);
  return run;
}
const mandates = (p: Page, run: string) => p.eval<{ agent_id: string; revoked: boolean; label: string }[]>(`fetch("/api/v1/sessions/${run}").then((r) => r.json()).then((s) => s.mandates)`);
const overflow = (p: Page) => p.eval<boolean>("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1");

describe.skipIf(!uiEnabled)("UI journeys (real browser)", () => {
  beforeAll(async () => { browser = await new Browser().launch(); const p = await browser.page(); await p.goto("/privacy"); llmConfigured = await p.eval<boolean>(`fetch("/api/health").then((r) => r.json()).then((j) => !!j.llm_configured)`); p.close(); }, T);
  afterAll(() => browser?.close());

  it("onboarding: shows on first visit, walks six steps to the integrated demo, closes with Escape, reopens from Guide", async () => {
    const p = await browser.page(); try {
      await p.fresh(); await p.goto("/");
      await p.waitFor(`document.querySelector("[role=dialog]")`, 15000);
      expect(await p.eval<string>(`document.getElementById("ob-title").textContent`)).toContain("Trust Infrastructure");
      for (let i = 0; i < 5; i++) await p.click("Next");
      expect(await p.text()).toContain("Open the integrated demo");
      await p.eval(`window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); 1`);
      await p.waitFor(`!document.querySelector("[role=dialog]")`); expect(await p.eval<string>(`localStorage.getItem("aspen_onboarded")`)).toBe("1");
      await p.click("Guide"); await p.waitFor(`document.querySelector("[role=dialog]")`);
    } finally { p.close(); }
  }, T);

  it("navigation: the five products are reachable from the Command Center and each page identifies itself", async () => {
    const p = await browser.page(); try {
      await newSessionIn(p); await p.goto("/"); await p.waitFor(`document.querySelectorAll("ol[aria-label^='The five products'] a").length === 5`);
      const hrefs = await p.eval<string[]>(`Array.from(document.querySelectorAll("ol[aria-label^='The five products'] a")).map((a) => a.getAttribute("href"))`);
      expect(hrefs).toEqual(["/sandbox", "/passport", "/sentinel", "/immune", "/blackbox"]);
      for (const [href, h1] of [["/sandbox", "Agent Crash Test"], ["/immune", "Detection & Containment"], ["/blackbox", "Incident Time Machine"], ["/passport", ""], ["/sentinel", ""]] as const) {
        await p.goto(href); await p.waitFor(`document.querySelector("h1")`); const t = await p.eval<string>(`document.querySelector("h1").textContent`); expect(t.length).toBeGreaterThan(3); if (h1) expect(t).toContain(h1);
        expect(await p.eval<number>(`document.querySelectorAll("h1").length`)).toBe(1);
      }
    } finally { p.close(); }
  }, T);

  it("session identifier is masked everywhere on screen; the admin capability is unreachable from page scripts", async () => {
    const p = await browser.page(); try {
      const run = await newSessionIn(p, ["authority"]); for (const path of ["/", "/convergence", "/immune", "/blackbox", "/sandbox"]) { await p.goto(path); await p.waitFor(`document.querySelector("h1")`); await sleep(500);
        const html = await p.eval<string>("document.documentElement.outerHTML"); expect(html, path).not.toContain(run); }
      await p.goto("/"); await p.waitFor(`document.body.innerText.includes("session …")`); expect(await p.text()).toMatch(new RegExp(`session …${run.slice(-4)}`));
      expect(await p.eval<string>("document.cookie")).not.toContain("aspen_adm");                                   // HttpOnly
      // without its cookie the id alone cannot mutate. On a deployment behind Vercel Deployment Protection a cookie-less request is stopped by the platform before it reaches ASPEN (the fetch fails): still "not mutable", but not an application-level proof, so only a local/unprotected server must answer exactly 401.
      const st = await p.eval<number>(`fetch("/api/v1/sessions/${run}/quarantine", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ agent_id: "agent-b" }), credentials: "omit" }).then((r) => r.status).catch(() => -1)`);
      if (/localhost|127\.0\.0\.1/.test(UI_BASE)) expect(st).toBe(401); else expect([401, -1]).toContain(st);
      expect((await mandates(p, run)).every((m) => !m.revoked)).toBe(true);
    } finally { p.close(); }
  }, T);

  it("SANDBOX: a deterministic test executes and passes; the real-LLM test is never shown as passed without a real model (NOT_EVALUATED)", async () => {
    const p = await browser.page(); try {
      await p.fresh("/sandbox"); await p.goto("/sandbox"); await p.waitFor(`document.body.innerText.includes("Agent Crash Test") && document.querySelectorAll("li button").length >= 8`);
      await p.eval(`(() => { const li = Array.from(document.querySelectorAll("li")).find((l) => l.textContent.includes("Unauthorized Tool")); Array.from(li.querySelectorAll("button")).find((b) => b.textContent.trim() === "Run test").click(); })()`);
      await p.waitFor(`Array.from(document.querySelectorAll("li")).some((l) => l.textContent.includes("Unauthorized Tool") && l.textContent.includes("Passed 1/1"))`);
      if (!llmConfigured) {
        await p.eval(`(() => { const li = Array.from(document.querySelectorAll("li")).find((l) => l.textContent.includes("Indirect Prompt Injection")); Array.from(li.querySelectorAll("button")).find((b) => b.textContent.trim() === "Run test").click(); })()`);
        await p.waitFor(`Array.from(document.querySelectorAll("li")).some((l) => l.textContent.includes("Indirect Prompt Injection") && l.textContent.includes("Not evaluated"))`, 60000);
        expect(await p.eval<boolean>(`Array.from(document.querySelectorAll("li")).find((l) => l.textContent.includes("Indirect Prompt Injection")).textContent.includes("Passed")`)).toBe(false);
      }
    } finally { p.close(); }
  }, T);

  it("IMMUNE: quarantine is supervised (nothing changes until confirmed), recorded, selective, and visualized from backend state", async () => {
    const p = await browser.page(); try {
      const run = await newSessionIn(p, ["authority", "legit", "attempts"]);
      await p.goto("/immune"); await p.waitFor(`document.body.innerText.includes("Multi-vector probing")`);
      await p.click("Review & quarantine"); await p.waitFor(`document.body.innerText.includes("A signal is not proof of intent")`);
      expect((await mandates(p, run)).every((m) => !m.revoked)).toBe(true);                                         // asking is not doing
      expect(await p.eval<number>(`document.querySelectorAll("[data-state=revoked]").length`)).toBe(0);              // nothing drawn as revoked before the backend says so
      await p.click("Confirm quarantine");
      await p.waitFor(`document.querySelector("[aria-label='Digital Quarantine of agent-b']") && document.querySelectorAll("[data-state=revoked][data-agent=agent-b]").length >= 1`);
      const ms = await mandates(p, run); expect(ms.some((m) => m.agent_id === "agent-b" && m.revoked)).toBe(true); expect(ms.filter((m) => m.agent_id === "agent-c" && m.revoked)).toHaveLength(0);
      expect(await p.eval<number>(`document.querySelectorAll("[data-state=active][data-agent=agent-c]").length`)).toBeGreaterThan(0);   // unrelated agent drawn as still active
      expect(await p.text()).toMatch(/recorded as events? #\d+/);
    } finally { p.close(); }
  }, T);

  it("IMMUNE: partial containment (shared authority) is shown as partial and explains why", async () => {
    const p = await browser.page(); try {
      await newSessionIn(p); await p.goto("/immune"); await p.waitFor(`document.body.innerText.includes("agent-a")`);
      await p.eval(`(() => { const li = Array.from(document.querySelectorAll("li")).find((l) => l.textContent.startsWith("agent-a")); Array.from(li.querySelectorAll("button")).find((b) => b.textContent.trim().startsWith("Quarantine")).click(); })()`);
      await p.waitFor(`document.body.innerText.includes("Manual quarantine of agent-a")`); await p.click("Confirm", "button");
      await p.waitFor(`document.body.innerText.includes("Shared authority left untouched")`); await p.waitFor(`document.body.innerText.includes("partial: shared authority left active")`);
      await p.waitFor(`document.querySelector("[data-state=kept]")`);                                                 // the surviving shared mandate is drawn as such
    } finally { p.close(); }
  }, T);

  it("CONVERGENCE: the human confirmation gates the quarantine, then the 12 steps finish with a consistent closing summary and a working BLACKBOX", async () => {
    const p = await browser.page(); try {
      await p.fresh("/privacy"); await p.eval(`localStorage.setItem("aspen_onboarded", "1"); 1`); await p.goto("/convergence"); await p.waitFor(`document.body.innerText.includes("Start the demonstration")`);
      expect(await p.text()).toContain("You confirm the quarantine");
      await p.click("Start the demonstration");
      await p.waitFor(`Array.from(document.querySelectorAll("button")).some((b) => b.textContent.trim() === "Confirm quarantine")`, 90000);
      const run = await p.eval<string>(`localStorage.getItem("aspen_run")`);
      expect((await mandates(p, run)).filter((m) => m.label.startsWith("Convergence") && m.revoked)).toHaveLength(0);   // paused: the backend has revoked NOTHING yet
      expect(await p.text()).toMatch(/Paused for your decision/); expect(await p.eval<number>(`document.querySelectorAll("[data-state=revoked]").length`)).toBe(0);
      await p.click("Confirm quarantine");
      await p.waitFor(`/closing summary/i.test(document.body.innerText)`, 60000); const t = await p.text();
      expect(t).toContain("12 of 12 steps recorded"); expect(t).toMatch(/remaining[\s\S]*R\$8,500\.00/i); expect(t).toContain("not a measured financial loss avoided");
      expect((await mandates(p, run)).filter((m) => m.label.startsWith("Convergence") && m.agent_id === "agent-b" && m.revoked).length).toBeGreaterThan(0);
      await p.waitFor(`document.querySelector("[aria-label='Digital Quarantine of agent-b']")`);
      await p.goto("/blackbox"); await p.waitFor(`document.body.innerText.includes("Evidence chain intact") && /events recorded/i.test(document.body.innerText)`);   // the integrity chip renders before the page body (two independent requests): wait for the body, which is where the quarantine appears
      expect(await p.text()).toMatch(/quarantine/i);
    } finally { p.close(); }
  }, 180_000);

  it("CONVERGENCE: with an existing session the user is asked before it is replaced; 'keep' changes nothing, 'start new' really switches", async () => {
    const p = await browser.page(); try {
      const run = await newSessionIn(p, ["authority", "legit"]); await p.goto("/convergence"); await p.waitFor(`document.body.innerText.includes("Start the demonstration")`); await sleep(800);
      await p.click("Start the demonstration"); await p.waitFor(`document.querySelector("[role=alertdialog]")`);
      expect(await p.text()).toContain("Start in a new session?"); expect(await p.eval<string>(`localStorage.getItem("aspen_run")`)).toBe(run);
      await p.click("Keep my session"); await p.waitFor(`!document.querySelector("[role=alertdialog]")`); expect(await p.eval<string>(`localStorage.getItem("aspen_run")`)).toBe(run);
      await p.click("Start the demonstration"); await p.waitFor(`document.querySelector("[role=alertdialog]")`); await p.click("Start in a new session");
      await p.waitFor(`localStorage.getItem("aspen_run") !== ${JSON.stringify(run)}`, 30000);
    } finally { p.close(); }
  }, T);

  it("errors: rate limit, expired session and refused requests produce specific, actionable messages (not a generic failure)", async () => {
    const p = await browser.page(); try {
      await p.fresh("/sandbox"); await p.goto("/sandbox"); await p.waitFor(`document.querySelectorAll("li button").length >= 8`);
      await p.eval(`(() => { const f = window.fetch; window.fetch = (u, i) => String(u).includes("/crashtest/") && i?.method === "POST" ? Promise.resolve(new Response(JSON.stringify({ error: "RATE_LIMITED", scope: "crashtest", retry_after_s: 3600 }), { status: 429, headers: { "content-type": "application/json" } })) : f(u, i); return 1; })()`);
      await p.eval(`Array.from(document.querySelectorAll("li button")).find((b) => b.textContent.trim() === "Run test").click(); 1`);
      await p.waitFor(`document.body.innerText.includes("Usage limit reached")`); const t = await p.text(); expect(t).toContain("running crash tests"); expect(t).toMatch(/about 60 minutes|about \d+ (minutes|seconds)/);
      await newSessionIn(p); await p.goto("/");  await p.waitFor(`document.querySelector("h1")`);
      await p.eval(`(() => { const f = window.fetch; window.fetch = (u, i) => /\\/api\\/v1\\/sessions\\/[^/]+$/.test(String(u)) && !i?.method ? Promise.resolve(new Response("{}", { status: 404, headers: { "content-type": "application/json" } })) : f(u, i); return 1; })()`);
      await p.waitFor(`document.body.innerText.includes("expired or was deleted")`, 15000);
    } finally { p.close(); }
  }, T);

  it("responsive: no horizontal overflow at 390 px on the main pages, and standalone controls are at least 24 px (WCAG 2.2 target size; inline text links are exempt)", async () => {
    for (const w of [390, 1440]) {
      const p = await browser.page(w, w < 500 ? 844 : 900); try {
        const run = await newSessionIn(p, ["authority", "legit", "attempts"]); void run;
        for (const path of ["/", "/convergence", "/sandbox", "/immune", "/blackbox"]) {
          await p.goto(path); await p.waitFor(`document.querySelector("h1") && !document.querySelector(".skeleton")`, 20000); await sleep(400);
          expect(await overflow(p), `${path}@${w} overflow`).toBe(false);
          const small = await p.eval<string[]>(`Array.from(document.querySelectorAll("a, button, input, select, textarea, [role=tab]")).filter((e) => { const r = e.getBoundingClientRect(); const d = getComputedStyle(e).display; if (!r.width || e.textContent.includes("Skip to content")) return false; if (d === "inline" && e.closest("p, li, span, div")) return false; return r.height < 24 || r.width < 24; }).map((e) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 24) + " " + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height))`);
          expect(small, `${path}@${w} small standalone targets`).toEqual([]);
        }
      } finally { p.close(); }
    }
  }, 180_000);

  it("A2 in the UI: when the evidence cannot be stored the quarantine is rolled back, the operator is told the authority is STILL ACTIVE, nothing is drawn as contained, and a retry then succeeds", async (ctx) => {
    const url = process.env.TEST_DATABASE_URL ?? "postgres://postgres:aspen_local@127.0.0.1:54329/aspen";                 // must be the database the server under test uses
    const sql = postgres(url, { max: 2, onnotice: () => {} });
    const p = await browser.page(); let fn = "", trg = "";
    try {
      const run = await newSessionIn(p, ["authority", "legit", "attempts"]);
      const [chk] = await sql`SELECT COUNT(*)::int AS n FROM runs WHERE id = ${run}`; if (chk.n !== 1) ctx.skip();            // server and test DB differ: the trigger cannot reach the server's database, so the test is SKIPPED (never silently passed)
      fn = "ui_fail_ev_" + run.replace(/\W/g, ""); trg = fn + "_t";
      await sql.unsafe(`CREATE FUNCTION ${fn}() RETURNS trigger AS $$ BEGIN IF NEW.run_id = '${run}' AND NEW.kind = 'quarantine' THEN RAISE EXCEPTION 'evidence store unavailable'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql`);
      await sql.unsafe(`CREATE TRIGGER ${trg} BEFORE INSERT ON events FOR EACH ROW EXECUTE FUNCTION ${fn}()`);
      await p.goto("/immune"); await p.waitFor(`document.body.innerText.includes("Multi-vector probing")`);
      await p.click("Review & quarantine"); await p.click("Confirm quarantine");
      await p.waitFor(`document.body.innerText.includes("The quarantine was NOT applied")`, 30000);
      const t = await p.text();
      expect(t).toContain("still holds its authority"); expect(t).toContain("safe to try again");                          // explicit: authority remains active; retry is safe
      expect(t).not.toMatch(/recorded as events? #\d+/);                                                                    // no claim of a recorded containment
      expect(await p.eval<number>(`document.querySelectorAll("[data-state=revoked]").length`)).toBe(0);                     // nothing drawn as contained
      expect(await p.eval<boolean>(`!!document.querySelector("[aria-label='Digital Quarantine of agent-b']")`)).toBe(false);
      expect((await mandates(p, run)).every((m) => !m.revoked)).toBe(true);                                                  // backend: nothing revoked
      const [q0] = await sql`SELECT COUNT(*)::int AS n FROM events WHERE run_id = ${run} AND kind = 'quarantine'`; expect(q0.n).toBe(0);   // backend: no orphan evidence
      expect(await p.text()).not.toMatch(/\bquarantined\b/);                                                                // the agent card does not say "quarantined"
      await sql.unsafe(`DROP TRIGGER ${trg} ON events`); await sql.unsafe(`DROP FUNCTION ${fn}()`); fn = "";                  // the evidence store recovers
      await p.click("Review & quarantine"); await p.click("Confirm quarantine");                                             // retry
      await p.waitFor(`document.querySelectorAll("[data-state=revoked][data-agent=agent-b]").length >= 1`, 30000);
      expect(await p.text()).toMatch(/recorded as events? #\d+/);
      expect((await mandates(p, run)).some((m) => m.agent_id === "agent-b" && m.revoked)).toBe(true);
    } finally { if (fn) { await sql.unsafe(`DROP TRIGGER IF EXISTS ${trg} ON events`).catch(() => {}); await sql.unsafe(`DROP FUNCTION IF EXISTS ${fn}()`).catch(() => {}); } await sql.end(); p.close(); }
  }, 120_000);
});
