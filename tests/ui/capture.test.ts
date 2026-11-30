import { it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { Browser, uiEnabled, sleep } from "./cdp";
import { DICT } from "../../src/i18n/dict";

/** Evidence capture (Order 016-D). ASPEN_SHOTS_DIR=… ASPEN_SHOT_PREFIX=before|after ASPEN_UI_BASE=… . Captures every page: empty session, then after demos B/C + the integrated demonstration. */
const OUT = process.env.ASPEN_SHOTS_DIR; const PRE = process.env.ASPEN_SHOT_PREFIX ?? "shot";
const PAGES = [["home", "/"], ["convergence", "/convergence"], ["passport", "/passport"], ["sentinel", "/sentinel"], ["sandbox", "/sandbox"], ["immune", "/immune"], ["blackbox", "/blackbox"], ["authority", "/authority"], ["authorization", "/authorization"], ["activity", "/activity"], ["twin", "/twin"], ["start", "/start"]];
const WIDTHS = (process.env.ASPEN_SHOT_WIDTHS ?? "1440,390").split(",").map(Number); const LANGS = (process.env.ASPEN_SHOT_LANGS ?? "en").split(",");
it.skipIf(!uiEnabled || !OUT)("capture", async () => {
  mkdirSync(OUT!, { recursive: true }); const b = await new Browser().launch();
  for (const lang of LANGS) for (const w of WIDTHS) {
    const p = await b.page(w, w < 500 ? 844 : 900);
    const shot = async (n: string, full = true) => { if (full) { const h = await p.eval<number>("Math.min(document.documentElement.scrollHeight, 3200)"); await p.send("Emulation.setDeviceMetricsOverride", { width: w, height: Math.max(h, 700), deviceScaleFactor: 1, mobile: w < 500 }); await sleep(250); } const r = await p.send("Page.captureScreenshot", { format: "png" }) as unknown as { result: { data: string } }; writeFileSync(`${OUT}/${PRE}-${lang}-${w}-${n}.png`, Buffer.from(r.result.data, "base64")); await p.send("Emulation.setDeviceMetricsOverride", { width: w, height: w < 500 ? 844 : 900, deviceScaleFactor: 1, mobile: w < 500 }); };
    await p.fresh(); await p.eval(`localStorage.setItem("aspen_onboarded","1"); localStorage.setItem("aspen_lang","${lang}"); 1`);
    const go = async (path: string) => { await p.goto(path); await p.waitFor(`document.querySelector("h1")`, 20000).catch(() => {}); await sleep(500); };
    for (const [n, path] of PAGES) { if (n === "convergence" || n === "start" || n === "twin" || path === "/") await go(path); else continue; await shot(`empty-${n}`); }
    // data: demos B and C on home, then the integrated demonstration
    await go("/"); const d = DICT[lang as "pt" | "es"] ?? {}; const tt = (k: string) => (lang === "en" ? k : d[k] ?? k);
    await p.click(tt("Run demo B")).catch(() => {}); await sleep(2500); await p.click(tt("Run demo C")).catch(() => {}); await sleep(2500);
    await go("/convergence");
    const started = await p.click(tt("Start the demonstration")).then(() => true).catch(() => false);
    if (started) { await sleep(600); await p.click(tt("Start in a new session")).catch(() => {}); }
    if (started) { await p.waitFor(`document.body.innerText.toLowerCase().includes(${JSON.stringify(tt("Paused for your decision").toLowerCase())})`, 60000).catch(() => {}); await sleep(500); await shot("convergence-paused"); await p.click(tt("Confirm quarantine")).catch(() => {}); await sleep(3500); await shot("convergence-summary"); }
    for (const [n, path] of PAGES) { await go(path); await shot(n); }
    p.close();
  }
  b.close();
}, 900000);
