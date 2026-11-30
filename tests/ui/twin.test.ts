import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Browser, uiEnabled, sleep } from "./cdp";

/** Order 016-D: the Digital Risk Twin against REAL session data (needs a running server + Chrome). */
const T = 120_000; let browser: Browser;
const fmt = (c: number) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "BRL" });
describe.skipIf(!uiEnabled)("Digital Risk Twin (real browser, real session)", () => {
  beforeAll(async () => { browser = await new Browser().launch(); }, T);
  afterAll(() => browser?.close());

  it("overview numbers equal the engine's data; a what-if never mutates the session, calls no API and can be reset", async () => {
    const p = await browser.page(1440, 900); try {
      await p.fresh(); await p.eval(`localStorage.setItem("aspen_onboarded","1"); 1`); await p.goto("/");
      await p.waitFor(`document.querySelector("h1")`, 20000);
      await p.waitFor(`document.body.innerText.includes("Run demo B")`, 20000); await p.click("Run demo B"); await sleep(2500); await p.click("Run demo C"); await sleep(2500);
      const run = await p.eval<string>(`localStorage.getItem("aspen_run")`);
      const api = () => p.eval<{ mandates: { id: string; parent_id: string | null; cap_cents: number; consumed_cents: number; revoked: boolean }[]; events: unknown[]; executed: { total_cents: number } }>(`fetch("/api/v1/sessions/${run}").then((r) => r.json())`);
      const before = await api(); const roots = before.mandates.filter((m) => !m.parent_id);
      const granted = roots.reduce((a, m) => a + m.cap_cents, 0), consumed = roots.reduce((a, m) => a + m.consumed_cents, 0);
      expect(consumed).toBe(before.executed.total_cents);                                    // the engine's own identity that the Twin relies on
      await p.goto("/twin"); await p.waitFor(`document.querySelector("h1") && !document.querySelector(".skeleton")`, 20000); await sleep(500);
      const txt = await p.text(); expect(txt).toContain(fmt(granted)); expect(txt).toContain(fmt(consumed));
      expect(txt).toContain(fmt(granted - consumed));                                        // remaining exposure of independent roots, shared budgets counted once
      await p.eval(`window.__writes = 0; const f = window.fetch; window.fetch = (u, i) => { if (i && i.method && i.method !== "GET") window.__writes++; return f(u, i); }; 1`);
      await p.click("What-if analysis");
      await p.eval(`(() => { const sels = document.querySelectorAll("select"); const s = sels[1]; const o = Array.from(s.options).find((x) => x.value); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(s, o.value); s.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`);
      await p.click("Simulate"); await p.waitFor(`/current state/i.test(document.body.innerText) && /simulated state/i.test(document.body.innerText)`, 10000);
      expect(await p.eval<number>("window.__writes")).toBe(0);                               // no mutating request was made
      const after = await api(); expect(JSON.stringify(after.mandates)).toBe(JSON.stringify(before.mandates)); expect(after.events.length).toBe(before.events.length);
      await p.click("Reset"); await sleep(300);
      expect(await p.eval<number>("window.__writes")).toBe(0);
    } finally { p.close(); }
  }, T);

  it("renders in PT and ES without horizontal overflow at 390 px", async () => {
    for (const lang of ["pt", "es"]) {
      const p = await browser.page(390, 844); try {
        await p.fresh(); await p.eval(`localStorage.setItem("aspen_onboarded","1"); localStorage.setItem("aspen_lang","${lang}"); 1`);
        await p.goto("/twin"); await p.waitFor(`document.querySelector("h1")`, 20000); await sleep(600);
        expect(await p.eval<boolean>("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"), `twin ${lang}`).toBe(false);
        await p.goto("/start"); await p.waitFor(`document.querySelector("h1")`, 20000); await sleep(400);
        expect(await p.eval<boolean>("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"), `start ${lang}`).toBe(false);
      } finally { p.close(); }
    }
  }, T);
});
