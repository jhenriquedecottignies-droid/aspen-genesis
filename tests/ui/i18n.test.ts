import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { Browser, Page, uiEnabled, sleep } from "./cdp";
import { DICT } from "../../src/i18n/dict";

/** Order 016-C: language switcher, persistence, session preservation, overflow in EN/PT/ES. Needs a running server (ASPEN_UI_BASE) and Chrome. Optional ASPEN_SHOTS_DIR saves screenshots. */
const T = 180_000; const SHOTS = process.env.ASPEN_SHOTS_DIR; let browser: Browser;
const PAGES = ["/", "/convergence", "/passport", "/sentinel", "/sandbox", "/immune", "/blackbox", "/authority", "/authorization", "/activity", "/privacy", "/design-system", "/twin", "/start"];
const overflow = (p: Page) => p.eval<boolean>("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1");
const setLang = (p: Page, l: string) => p.eval(`localStorage.setItem("aspen_lang", "${l}"); 1`);
async function shot(p: Page, name: string) { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); const r = await p.send("Page.captureScreenshot", { format: "png" }) as unknown as { result: { data: string } }; writeFileSync(`${SHOTS}/${name}.png`, Buffer.from(r.result.data, "base64")); }

describe.skipIf(!uiEnabled)("i18n (real browser)", () => {
  beforeAll(async () => { browser = await new Browser().launch(); }, T);
  afterAll(() => browser?.close());

  it("English by default; the selector switches language without reload or losing the session, persists across reload, and updates <html lang>", async () => {
    const p = await browser.page(); try {
      await p.fresh(); await p.goto("/");
      await p.eval(`document.querySelector("[role=dialog]") ? (localStorage.setItem("aspen_onboarded","1"), 1) : 1`); await p.goto("/");
      await p.waitFor(`document.querySelector("h1") && !document.querySelector(".skeleton")`, 20000);
      expect(await p.eval<string>("document.documentElement.lang")).toBe("en");
      const run = await p.eval<string>(`localStorage.getItem("aspen_run")`); expect(run).toBeTruthy();
      await p.eval(`window.__marker = 42; 1`);
      // keyboard: focus the selector, open with ArrowDown, move, select with Enter
      await p.eval(`document.querySelector("button[aria-haspopup=listbox]").focus(); 1`);
      await p.eval(`document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); 1`);
      await p.waitFor(`document.querySelector("[role=listbox]")`);
      expect(await p.eval<number>(`document.querySelectorAll("[role=option]").length`)).toBe(3);
      expect(await p.eval<string>(`document.querySelector("[role=option][aria-selected=true]").textContent`)).toContain("English");
      await p.eval(`document.querySelector("[role=listbox]").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); 1`); await sleep(150);   // one key at a time, like a person
      await p.eval(`document.querySelector("[role=listbox]").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); 1`);
      await p.waitFor(`document.documentElement.lang === "pt"`);
      expect(await p.eval<number>("window.__marker")).toBe(42);                            // no page reload
      expect(await p.eval<string>(`localStorage.getItem("aspen_run")`)).toBe(run);          // same session
      expect(await p.text()).toContain(DICT.pt["Run demo A"] ?? "Executar demo A");
      expect(await p.eval<string>(`localStorage.getItem("aspen_lang")`)).toBe("pt");
      await p.goto("/convergence");                                                        // persists across navigation + reload
      await p.waitFor(`document.documentElement.lang === "pt"`);
      expect(await p.eval<string>(`localStorage.getItem("aspen_run")`)).toBe(run);
      await p.eval(`document.querySelector("button[aria-haspopup=listbox]").click(); 1`); await p.waitFor(`document.querySelector("[role=listbox]")`);
      await p.eval(`Array.from(document.querySelectorAll("[role=option]")).find((o) => o.textContent.includes("Español")).click(); 1`);
      await p.waitFor(`document.documentElement.lang === "es"`);
      await p.eval(`document.querySelector("button[aria-haspopup=listbox]").click(); 1`); await p.waitFor(`document.querySelector("[role=listbox]")`);
      await p.eval(`Array.from(document.querySelectorAll("[role=option]")).find((o) => o.textContent.includes("English")).click(); 1`);
      await p.waitFor(`document.documentElement.lang === "en"`);
    } finally { p.close(); }
  }, T);

  for (const lang of ["en", "pt", "es"]) for (const w of [320, 390, 1440]) {
    it(`no horizontal overflow and the document language is ${lang} on every page @${w}`, async () => {
      const p = await browser.page(w, w < 500 ? 844 : 900); try {
        await p.fresh(); await p.eval(`localStorage.setItem("aspen_onboarded","1"); 1`); await setLang(p, lang);
        for (const path of PAGES) {
          await p.goto(path); await p.waitFor(path === "/design-system" ? `document.querySelector("h1")` : `document.querySelector("h1") && !document.querySelector(".skeleton")`, 20000); await sleep(300);   // the design-system page shows a Skeleton sample on purpose
          expect(await p.eval<string>("document.documentElement.lang"), `${path} lang`).toBe(lang);
          expect(await overflow(p), `${path}@${w}/${lang} overflow`).toBe(false);
          if (path === "/" || path === "/convergence" || path === "/blackbox") await shot(p, `${lang}-${w}${path === "/" ? "-home" : path.replace("/", "-")}`);
        }
      } finally { p.close(); }
    }, T);
  }

  for (const lang of ["pt", "es"]) it(`full integrated demonstration runs in ${lang} and the Incident Time Machine opens`, async () => {
    const p = await browser.page(); try {
      await p.fresh(); await p.eval(`localStorage.setItem("aspen_onboarded","1"); 1`); await setLang(p, lang);
      const d = DICT[lang as "pt" | "es"];
      await p.goto("/convergence"); await p.waitFor(`document.body.innerText.includes(${JSON.stringify(d["Start the demonstration"])})`, 20000);
      await p.click(d["Start the demonstration"]);
      await p.waitFor(`document.body.innerText.includes(${JSON.stringify(d["Paused for your decision"])})`, 60000); await shot(p, `${lang}-convergence-paused`);
      await p.click(d["Confirm quarantine"]);
      await p.waitFor(`document.body.innerText.includes(${JSON.stringify(d["Open the Incident Time Machine →"])})`, 30000); await shot(p, `${lang}-convergence-summary`);
      await p.click(d["Open the Incident Time Machine →"]);
      await p.waitFor(`/quarantin|cuarentena/i.test(document.body.innerText)`, 20000); await sleep(400); await shot(p, `${lang}-blackbox`);
    } finally { p.close(); }
  }, T);
});
